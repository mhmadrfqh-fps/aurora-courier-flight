// Aurora Courier: fly the archipelago mail route at dusk.
// Six legs — takeoff, three ring gates, a mail drop and a final landing —
// with fuel, hull, wind and stall turning the route into decisions.
import { MISSIONS, terrainHeight, ISLANDS } from './world.js';
import { newPlane, stepFlight, KT } from './flight.js';
import { renderScene } from './render.js';
import { drawHud, drawTitle, drawEnd } from './hud.js';
import { startAudio, updateAudio, sfx } from './audio.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');

const state = {
  mode: 'title',           // title | flying | paused | ended
  plane: newPlane(),
  missionIndex: 0,
  score: 0,
  best: Number(localStorage.getItem('aurora-courier-best') || 0),
  message: '', messageUntil: 0,
  time: 0, won: false, endReason: '',
  legStart: 0, dropped: false,
};
Object.defineProperty(state, 'mission', { get: () => MISSIONS[state.missionIndex] || null });
Object.defineProperty(state, 'missionCount', { get: () => MISSIONS.length });

const keys = new Set();
let mouseStick = null;

addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  startAudio();
  if (state.mode === 'title' && (e.code === 'Enter' || e.code === 'Space')) beginSortie();
  else if (e.code === 'KeyR') beginSortie();
  else if (e.code === 'KeyP' && (state.mode === 'flying' || state.mode === 'paused'))
    state.mode = state.mode === 'flying' ? 'paused' : 'flying';
  else if (e.code === 'Space' && state.mode === 'flying') tryDrop();
  else if (e.code === 'KeyL' && state.mode === 'flying') tryService();
});
addEventListener('keyup', (e) => keys.delete(e.code));
canvas.addEventListener('pointerdown', (e) => {
  startAudio();
  if (state.mode === 'title') { beginSortie(); return; }
  mouseStick = { x: e.clientX, y: e.clientY };
});
addEventListener('pointermove', (e) => {
  if (!mouseStick) return;
  mouseStick.dx = (e.clientX - mouseStick.x) / 130;
  mouseStick.dy = (e.clientY - mouseStick.y) / 130;
});
addEventListener('pointerup', () => { mouseStick = null; });

function readInput() {
  const input = { pitch: 0, roll: 0, throttleUp: false, throttleDown: false };
  if (keys.has('KeyS') || keys.has('ArrowDown')) input.pitch += 1;   // pull: nose up
  if (keys.has('KeyW') || keys.has('ArrowUp')) input.pitch -= 1;     // push: nose down
  if (keys.has('KeyA') || keys.has('ArrowLeft')) input.roll -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) input.roll += 1;
  if (keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Equal')) input.throttleUp = true;
  if (keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('Minus')) input.throttleDown = true;
  if (mouseStick && mouseStick.dx !== undefined) {
    input.roll = Math.max(-1, Math.min(1, mouseStick.dx));
    input.pitch = Math.max(-1, Math.min(1, mouseStick.dy));
  }
  return input;
}

function say(text, seconds = 3.4) {
  state.message = text;
  state.messageUntil = state.time + seconds;
}

function beginSortie() {
  state.plane = newPlane();
  state.missionIndex = 0;
  state.score = 0;
  state.mode = 'flying';
  state.won = false;
  state.legStart = state.time;
  say('Port Lumen tower: cleared for takeoff, wind northerly.', 4.5);
}

function completeLeg(points, text) {
  const legSeconds = state.time - state.legStart;
  const timeBonus = Math.max(0, Math.round(240 - legSeconds * 1.6));
  state.score += points + timeBonus;
  state.missionIndex++;
  state.legStart = state.time;
  say(`${text}  +${points + timeBonus}`, 4);
  if (state.missionIndex >= MISSIONS.length) endSortie(true, 'Every letter home before dark. The kettle is on at Aurora Head.');
}

function endSortie(won, reason) {
  state.mode = 'ended';
  state.won = won;
  state.endReason = reason;
  if (won) state.score += Math.round(state.plane.fuel * 4 + state.plane.hull * 3);
  state.best = Math.max(state.best, state.score);
  localStorage.setItem('aurora-courier-best', String(state.best));
}

function tryDrop() {
  const m = state.mission, p = state.plane;
  if (!m || m.kind !== 'drop' || !p.airborne) return;
  const d = Math.hypot(p.x - m.target.x, p.z - m.target.z);
  const agl = p.y - Math.max(terrainHeight(p.x, p.z), 0);
  if (d < m.target.r && agl < 215) {
    sfx.drop();
    completeLeg(600, 'Mail away — parachute open over Tallow Isle!');
  } else if (d < m.target.r) {
    say('Too high to drop — get below 700 ft AGL.', 2.6);
  } else {
    say('Not over the drop zone yet.', 2.2);
  }
}

function tryService() {
  const p = state.plane;
  if (p.airborne) { say('Service is on the ground: land at a lit runway first.', 2.6); return; }
  const near = ISLANDS.some((i) => i.runway && Math.hypot(p.x - i.runway.x, p.z - i.runway.z) < 620);
  if (!near) { say('No ground crew here — taxi to a lit runway.', 2.6); return; }
  const cost = Math.round((100 - p.fuel) * 1.2 + (100 - p.hull) * 1.5);
  state.score = Math.max(0, state.score - cost);
  p.fuel = 100; p.hull = 100;
  say(`Refuelled and patched up (−${cost} pts).`, 3.4);
  sfx.land();
}

function checkMission() {
  const m = state.mission, p = state.plane;
  if (!m) return;
  if (m.kind === 'takeoff' && p.airborne && p.y > 90) {
    sfx.gate();
    completeLeg(300, 'Airborne! North-east to the Kestrel gate.');
  } else if (m.kind === 'ring') {
    const d = Math.hypot(p.x - m.target.x, p.y - m.target.y, p.z - m.target.z);
    if (d < m.target.r) {
      sfx.gate();
      completeLeg(500, 'Clean through the gate!');
    }
  } else if (m.kind === 'land' && !p.airborne && p.landed) {
    const d = Math.hypot(p.x - m.target.x, p.z - m.target.z);
    if (d < 720 && p.speed * KT < 14) {
      sfx.land();
      completeLeg(700, 'Touchdown at Aurora Head.');
    }
  }
  if (p.crashed && state.mode === 'flying') {
    sfx.crash();
    endSortie(false, p.hull <= 0
      ? 'The little courier is bent beyond flying. The mail will go by boat.'
      : 'Ditched in the cold sea. A fishing boat picks you up, letters soggy.');
  }
  if (p.fuel <= 0 && !p.airborne && state.mode === 'flying' && m.kind !== 'land') {
    endSortie(false, 'Tanks dry on a quiet strip. The route waits for a fuel barge.');
  }
}

// Screenshot presets (?shot=1..4) place the plane mid-route for honest renders.
function applyShotPreset(n) {
  const p = state.plane;
  state.mode = 'flying';
  const presets = [
    null,
    { x: 3450, y: 400, z: -4550, heading: 0.68, pitch: 0.05, roll: -0.3, speed: 46, throttle: 0.72, mission: 1, score: 640 },
    { x: -4300, y: 600, z: -8100, heading: -0.93, pitch: 0.03, roll: 0.38, speed: 50, throttle: 0.8, mission: 2, score: 1520 },
    { x: -2650, y: 300, z: -16950, heading: -0.55, pitch: -0.04, roll: -0.18, speed: 38, throttle: 0.55, mission: 3, score: 2380 },
    { x: 2050, y: 190, z: -20850, heading: 0.16, pitch: -0.06, roll: 0.1, speed: 31, throttle: 0.42, mission: 5, score: 3410 },
  ];
  const s = presets[n];
  if (!s) return;
  Object.assign(p, s, { airborne: true, fuel: 68, hull: 92 });
  state.missionIndex = s.mission;
  state.score = s.score;
  say(MISSIONS[s.mission].title, 99);
}

const shot = Number(new URLSearchParams(location.search).get('shot') || 0);
if (shot >= 1 && shot <= 4) applyShotPreset(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;
  if (state.mode === 'flying' && !shot) {
    stepFlight(state.plane, readInput(), dt, state.time);
    checkMission();
    updateAudio(state.plane);
  }
  if (state.time > state.messageUntil) state.message = '';
  renderScene(ctx, state);
  drawHud(ctx, state);
  if (state.mode === 'title') drawTitle(ctx, state);
  if (state.mode === 'paused') {
    ctx.fillStyle = 'rgba(8,10,28,0.5)'; ctx.fillRect(0, 0, 1280, 720);
    ctx.fillStyle = '#fff7e6'; ctx.font = '700 44px Georgia,serif'; ctx.textAlign = 'center';
    ctx.fillText('PAUSED — press P to fly on', 640, 360);
  }
  if (state.mode === 'ended') drawEnd(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

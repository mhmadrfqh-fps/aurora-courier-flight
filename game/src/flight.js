// Flight model: throttle, pitch, bank, stall, wind, fuel, hull and ground contact.
import { terrainHeight, RUNWAY_ALT, ISLANDS } from './world.js';

export function newPlane() {
  return {
    x: 0, y: RUNWAY_ALT + 2, z: 640,          // on the Port Lumen runway, facing north
    heading: 0, pitch: 0, roll: 0,
    speed: 0, throttle: 0, vy: 0,
    fuel: 100, hull: 100, airborne: false, crashed: false, landed: false,
    stall: 0, shake: 0, prop: 0,
  };
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const KT = 1.944;          // m/s -> knots
export const FT = 3.281;          // m -> feet
export const STALL_KT = 48;

export function stepFlight(p, input, dt, time) {
  if (p.crashed) return;
  // Throttle lever: Shift/Ctrl or W/S in cruise trim; R/F also work.
  if (input.throttleUp) p.throttle = clamp(p.throttle + dt * 0.55, 0, 1);
  if (input.throttleDown) p.throttle = clamp(p.throttle - dt * 0.55, 0, 1);
  if (p.fuel <= 0) p.throttle = 0;

  // Pitch and roll answer at every speed, but authority fades near the stall.
  const authority = clamp(p.speed / 26, 0.15, 1);
  const pitchTarget = input.pitch * 0.42 * authority;
  p.pitch += (pitchTarget - p.pitch) * Math.min(1, dt * 2.6);
  const rollTarget = input.roll * 0.95 * authority;
  p.roll += (rollTarget - p.roll) * Math.min(1, dt * 3.2);

  // Engine, drag and gravity along the flight path.
  const thrust = p.throttle * 15.5;
  const drag = 0.0016 * p.speed * p.speed + Math.abs(p.roll) * 1.1;
  p.speed = Math.max(0, p.speed + (thrust - drag - Math.sin(p.pitch) * 9.8) * dt);

  const kt = p.speed * KT;
  p.stall = p.airborne && kt < STALL_KT ? clamp((STALL_KT - kt) / 14, 0, 1) : 0;

  // Turning comes from bank; a stalled wing drops and yaws.
  if (p.airborne) {
    p.heading += Math.sin(p.roll) * (9.8 / Math.max(18, p.speed)) * dt * 1.35;
    p.heading += p.stall * Math.sin(time * 2.1) * dt * 0.35;
  } else {
    p.heading += input.roll * dt * clamp(p.speed / 14, 0, 1) * 0.5; // nose-wheel steering
  }

  // Wind: a steady northerly with slow gusts that grow with altitude.
  const gust = Math.sin(time * 0.35) + 0.6 * Math.sin(time * 0.9 + 2);
  const windX = (2.2 + gust * 1.6) * clamp(p.y / 500, 0.2, 1.6);
  const windZ = 1.4 * clamp(p.y / 500, 0.2, 1.6);

  const vx = Math.sin(p.heading) * Math.cos(p.pitch) * p.speed + windX;
  const vz = -Math.cos(p.heading) * Math.cos(p.pitch) * p.speed + windZ;
  p.vy = Math.sin(p.pitch) * p.speed - p.stall * 7.5 - (p.speed < 16 && p.airborne ? 2.2 : 0);
  p.x += vx * dt;
  p.z += vz * dt;
  p.y += p.vy * dt;

  // Fuel burn makes throttle discipline matter on the long northern legs.
  if (p.throttle > 0.02) p.fuel = Math.max(0, p.fuel - dt * (0.32 + p.throttle * 1.05));
  p.prop += dt * (4 + p.throttle * 46);
  p.shake = Math.max(0, p.shake - dt * 2.4) + p.stall * dt * 1.4;

  const ground = Math.max(terrainHeight(p.x, p.z), 0);
  if (!p.airborne) {
    p.y = ground + 2;
    p.pitch *= 0.9;
    if (kt > 55 && input.pitch > 0.25) { p.airborne = true; p.y = ground + 3; }
    if (kt > 92) { p.airborne = true; p.y = ground + 3; } // lifted by speed alone
  } else if (p.y <= ground + 2) {
    touchDown(p, ground);
  }
}

function nearestRunway(p) {
  let best = null;
  for (const isl of ISLANDS) {
    if (!isl.runway) continue;
    const rw = isl.runway;
    const dx = p.x - rw.x, dz = p.z - rw.z;
    const along = dx * Math.sin(rw.heading) - dz * Math.cos(rw.heading);
    const across = dx * Math.cos(rw.heading) + dz * Math.sin(rw.heading);
    const d = Math.hypot(dx, dz);
    if (!best || d < best.d) best = { rw, along, across, d, name: isl.name };
  }
  return best;
}

function touchDown(p, ground) {
  const kt = p.speed * KT;
  const sink = -p.vy;
  const near = nearestRunway(p);
  const onStrip = near && Math.abs(near.across) < 46 && Math.abs(near.along) < near.rw.length / 2;
  const aligned = near && Math.abs(Math.sin(p.heading - near.rw.heading)) < 0.35;
  p.y = ground + 2;
  if (ground <= 1) { // ditched in the sea
    p.crashed = true; p.hull = Math.max(0, p.hull - 70); p.shake = 1.6; return;
  }
  if (sink > 7.5 || Math.abs(p.roll) > 0.55 || kt > 118) {
    p.crashed = true; p.hull = 0; p.shake = 2; return;
  }
  if (!onStrip) p.hull = Math.max(0, p.hull - 16);        // rough-field arrival
  else if (!aligned) p.hull = Math.max(0, p.hull - 8);
  else if (sink > 3.4) p.hull = Math.max(0, p.hull - 6);  // firm arrival
  p.airborne = false;
  p.landed = true;
  p.pitch = 0; p.roll *= 0.4; p.shake = Math.max(p.shake, sink * 0.14);
  if (p.hull <= 0) p.crashed = true;
}

export function headingDeg(p) {
  return ((p.heading * 180 / Math.PI) % 360 + 360) % 360;
}

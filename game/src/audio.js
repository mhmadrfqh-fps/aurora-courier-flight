// Procedural audio: engine hum tied to throttle, wind, chimes and thuds. No assets.
let ctx = null, engine = null, engineGain = null, windGain = null;

export function startAudio() {
  if (ctx) { ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engine = ctx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 55;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(lp).connect(engineGain).connect(ctx.destination);
    engine.start();
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const wind = ctx.createBufferSource(); wind.buffer = buf; wind.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    wind.connect(bp).connect(windGain).connect(ctx.destination);
    wind.start();
  } catch { ctx = null; }
}

export function updateAudio(plane) {
  if (!ctx) return;
  const t = ctx.currentTime;
  engine.frequency.setTargetAtTime(48 + plane.throttle * 95 + plane.speed * 0.35, t, 0.08);
  engineGain.gain.setTargetAtTime(0.015 + plane.throttle * 0.05, t, 0.1);
  windGain.gain.setTargetAtTime(Math.min(0.06, plane.speed * 0.0011), t, 0.15);
}

function tone(freq, dur, type = 'sine', vol = 0.12, when = 0) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  const t = ctx.currentTime + when;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + dur + 0.05);
}

export const sfx = {
  gate() { tone(880, 0.35); tone(1318, 0.5, 'sine', 0.1, 0.12); },
  drop() { tone(520, 0.4, 'triangle', 0.12); tone(780, 0.55, 'triangle', 0.1, 0.15); },
  land() { tone(196, 0.4, 'triangle', 0.14); tone(294, 0.6, 'triangle', 0.1, 0.14); },
  crash() { tone(90, 0.9, 'sawtooth', 0.16); tone(55, 1.2, 'square', 0.08, 0.05); },
  warn() { tone(1046, 0.16, 'square', 0.05); },
};

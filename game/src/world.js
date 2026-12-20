// The archipelago: islands, runways, ring gates, drop zones and the mail route.
// World units are metres. North is -Z, east is +X, altitude is +Y.

export const SEA_LEVEL = 0;

export const ISLANDS = [
  { name: 'Port Lumen',   x: 0,     z: 0,     r: 1500, peak: 210, hue: 96,  runway: { x: 0, z: 250, heading: 0, length: 900 } },
  { name: 'Kestrel Cay',  x: 5200,  z: -6800, r: 1100, peak: 300, hue: 82,  runway: { x: 5200, z: -6800, heading: 0.6, length: 700 } },
  { name: 'Vesper Rock',  x: -6400, z: -9800, r: 900,  peak: 460, hue: 68,  runway: null },
  { name: 'Maren Shoals', x: 9800,  z: -14200, r: 1300, peak: 180, hue: 104, runway: { x: 9800, z: -14200, heading: -0.4, length: 800 } },
  { name: 'Tallow Isle',  x: -3200, z: -17800, r: 1000, peak: 260, hue: 88,  runway: null },
  { name: 'Aurora Head',  x: 2400,  z: -22600, r: 1600, peak: 520, hue: 76,  runway: { x: 2400, z: -22100, heading: 0.15, length: 1000 } },
  { name: 'Gullspit',     x: -9800, z: -5200, r: 700,  peak: 120, hue: 112, runway: null },
  { name: 'Ember Atoll',  x: 12400, z: -4200, r: 850,  peak: 150, hue: 58,  runway: null },
];

// Smooth island height field: a raised dome with two noise octaves of ridges.
function ridgeNoise(x, z, seed) {
  return Math.sin(x * 0.0016 + seed) * Math.cos(z * 0.0013 - seed * 1.7)
       + 0.55 * Math.sin(x * 0.0041 - seed * 2.3) * Math.sin(z * 0.0037 + seed);
}

export function terrainHeight(x, z) {
  let h = -14; // seabed
  for (let i = 0; i < ISLANDS.length; i++) {
    const isl = ISLANDS[i];
    const dx = x - isl.x, dz = z - isl.z;
    const d = Math.hypot(dx, dz);
    if (d > isl.r * 1.25) continue;
    const t = Math.max(0, 1 - d / isl.r);
    const dome = Math.pow(t, 1.6) * isl.peak * 2.1;
    const rough = ridgeNoise(x, z, i * 3.1 + 1) * 26 * t;
    h = Math.max(h, dome + rough - 6);
  }
  // Flatten a shelf around every runway so landings read fairly.
  for (const isl of ISLANDS) {
    if (!isl.runway) continue;
    const rw = isl.runway;
    const dx = x - rw.x, dz = z - rw.z;
    const along = dx * Math.sin(rw.heading) - dz * Math.cos(rw.heading);
    const across = dx * Math.cos(rw.heading) + dz * Math.sin(rw.heading);
    if (Math.abs(along) < rw.length * 0.72 && Math.abs(across) < 260) {
      const blend = Math.max(0, 1 - Math.abs(across) / 260) * Math.max(0, 1 - Math.abs(along) / (rw.length * 0.72));
      h = h * (1 - blend) + 26 * blend;
    }
  }
  return h;
}

export const RUNWAY_ALT = 26;

// The mail route: each leg is a different job, so a sortie is a chain of decisions.
export const MISSIONS = [
  { kind: 'takeoff', title: 'Take off from Port Lumen', detail: 'Throttle up (Shift), rotate at 55 kt (pull S or Down).', target: null },
  { kind: 'ring', title: 'Thread the Kestrel gate', detail: 'Fly through the glowing ring over Kestrel Cay.', target: { x: 4300, y: 420, z: -5600, r: 95 } },
  { kind: 'ring', title: 'Thread the Vesper gate', detail: 'West to Vesper Rock — mind the ridge and the gusts.', target: { x: -5800, y: 560, z: -9200, r: 85 } },
  { kind: 'drop', title: 'Drop the mail at Tallow Isle', detail: 'Press Space over the lit drop zone below 700 ft.', target: { x: -3200, y: 0, z: -17800, r: 420 } },
  { kind: 'ring', title: 'Thread the Aurora gate', detail: 'North to Aurora Head, through the high ring.', target: { x: 2400, y: 720, z: -20800, r: 90 } },
  { kind: 'land', title: 'Land at Aurora Head', detail: 'Line up with the lit runway. Slow, level, gentle.', target: { x: 2400, y: RUNWAY_ALT, z: -22100, r: 500 } },
];

export function compassName(headingDeg) {
  const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return names[Math.round(((headingDeg % 360) + 360) % 360 / 45) % 8];
}

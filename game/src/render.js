// Chase-camera renderer: dusk sky, aurora, sea, island terrain, runway, gates, aircraft.
import { terrainHeight, ISLANDS } from './world.js';

const W = 1280, H = 720;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

function makeCamera(p) {
  const back = 34, up = 11;
  const cx = p.x - Math.sin(p.heading) * back;
  const cz = p.z + Math.cos(p.heading) * back;
  const cy = Math.max(p.y + up, terrainHeight(cx, cz) + 7);
  // Forward / right / up basis, pitched slightly down toward the horizon.
  const pitch = -0.055 + p.pitch * 0.35;
  const fx = Math.sin(p.heading) * Math.cos(pitch), fy = Math.sin(pitch), fz = -Math.cos(p.heading) * Math.cos(pitch);
  const rx = Math.cos(p.heading), rz = Math.sin(p.heading);
  const ux = -Math.sin(p.heading) * Math.sin(pitch), uy = Math.cos(pitch), uz = Math.cos(p.heading) * Math.sin(pitch);
  const focal = 760;
  return {
    project(x, y, z) {
      const dx = x - cx, dy = y - cy, dz = z - cz;
      const czd = dx * fx + dy * fy + dz * fz;
      if (czd < 4) return null;
      const sx = W / 2 + (dx * rx + dz * rz) / czd * focal;
      const sy = H / 2 - (dx * ux + dy * uy + dz * uz) / czd * focal;
      return { x: sx, y: sy, d: czd, s: focal / czd };
    },
    horizonY: H / 2 + Math.tan(-pitch) * focal,
  };
}

function drawSky(ctx, p, time) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#141b45'); g.addColorStop(0.42, '#3a3f7d');
  g.addColorStop(0.62, '#b45a6d'); g.addColorStop(0.74, '#f2a65e'); g.addColorStop(1, '#f7c873');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Stars fading in overhead.
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 130; i++) {
    const sx = (i * 173.3 + Math.sin(i) * 40) % W;
    const sy = (i * 97.7) % 300;
    ctx.globalAlpha = clamp(0.9 - sy / 320, 0, 0.9) * (0.5 + 0.5 * Math.sin(time * 2 + i));
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  // Aurora ribbons.
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = -40; x <= W + 40; x += 32) {
      const y = 66 + band * 34 + Math.sin(x * 0.004 + time * 0.35 + band * 1.7) * 26 + Math.sin(x * 0.011 - time * 0.2) * 10;
      x === -40 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    for (let x = W + 40; x >= -40; x -= 32) {
      const y = 128 + band * 34 + Math.sin(x * 0.004 + time * 0.35 + band * 1.7) * 26;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    const ag = ctx.createLinearGradient(0, 30, 0, 210);
    ag.addColorStop(0, `rgba(80,255,190,${0.20 - band * 0.05})`);
    ag.addColorStop(1, 'rgba(80,255,190,0)');
    ctx.fillStyle = ag; ctx.fill();
  }
  // Low sun, west of north.
  const sunA = Math.atan2(Math.sin(-0.9 - p.heading), Math.cos(-0.9 - p.heading));
  if (Math.abs(sunA) < 1.15) {
    const sx = W / 2 + Math.tan(sunA) * 760, sy = H * 0.60;
    const sg = ctx.createRadialGradient(sx, sy, 4, sx, sy, 190);
    sg.addColorStop(0, 'rgba(255,236,190,0.95)'); sg.addColorStop(0.18, 'rgba(255,190,110,0.55)');
    sg.addColorStop(1, 'rgba(255,160,90,0)');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sx, sy, 190, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe9bd'; ctx.beginPath(); ctx.arc(sx, sy, 30, 0, 7); ctx.fill();
  }
}

function terrainColor(h, slope, d) {
  const fog = clamp(d / 9000, 0, 0.82);
  let r, g, b;
  if (h < 2) { r = 32; g = 92; b = 118; }                    // shallows
  else if (h < 14) { r = 222; g = 196; b = 140; }            // sand
  else if (h < 130) { r = 74; g = 132; b = 74; }             // meadow
  else if (h < 300) { r = 58; g = 104; b = 66; }             // forest
  else if (h < 430) { r = 112; g = 96; b = 84; }             // rock
  else { r = 232; g = 228; b = 226; }                        // snow cap
  const shade = clamp(1 - slope * 0.55, 0.55, 1.08);
  r = lerp(r * shade, 244, fog); g = lerp(g * shade, 168, fog); b = lerp(b * shade, 120, fog);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

function drawTerrain(ctx, p, cam) {
  // Sea first: a full-screen base the islands rise from.
  const sg = ctx.createLinearGradient(0, cam.horizonY - 40, 0, H);
  sg.addColorStop(0, '#c97a63'); sg.addColorStop(0.25, '#5d5a86'); sg.addColorStop(1, '#16324f');
  ctx.fillStyle = sg; ctx.fillRect(0, Math.max(0, cam.horizonY - 40), W, H);

  const cell = 165, span = 42;
  const gx = Math.round(p.x / cell), gz = Math.round(p.z / cell);
  const cells = [];
  for (let i = -span; i < span; i++) {
    for (let j = -span; j < span; j++) {
      const x0 = (gx + i) * cell, z0 = (gz + j) * cell;
      const h00 = terrainHeight(x0, z0), h10 = terrainHeight(x0 + cell, z0);
      const h01 = terrainHeight(x0, z0 + cell), h11 = terrainHeight(x0 + cell, z0 + cell);
      if (Math.max(h00, h10, h01, h11) < 1.5) continue; // open water
      const a = cam.project(x0, Math.max(h00, 0), z0);
      const b = cam.project(x0 + cell, Math.max(h10, 0), z0);
      const c = cam.project(x0 + cell, Math.max(h11, 0), z0 + cell);
      const d = cam.project(x0, Math.max(h01, 0), z0 + cell);
      if (!a || !b || !c || !d) continue;
      if (Math.max(a.x, b.x, c.x, d.x) < -80 || Math.min(a.x, b.x, c.x, d.x) > W + 80) continue;
      const dist = (a.d + c.d) / 2;
      const slope = Math.abs(h10 - h00) + Math.abs(h01 - h00);
      cells.push({ a, b, c, d, dist, h: (h00 + h11) / 2, slope: slope / cell });
    }
  }
  cells.sort((m, n) => n.dist - m.dist);
  for (const q of cells) {
    ctx.fillStyle = terrainColor(q.h, q.slope, q.dist);
    ctx.beginPath();
    ctx.moveTo(q.a.x, q.a.y); ctx.lineTo(q.b.x, q.b.y); ctx.lineTo(q.c.x, q.c.y); ctx.lineTo(q.d.x, q.d.y);
    ctx.closePath(); ctx.fill();
  }
}

function drawRunways(ctx, cam, time) {
  for (const isl of ISLANDS) {
    if (!isl.runway) continue;
    const rw = isl.runway;
    const sx = Math.sin(rw.heading), cz = -Math.cos(rw.heading);
    const rx = Math.cos(rw.heading), rz = Math.sin(rw.heading);
    const corner = (along, across) => cam.project(
      rw.x + sx * along + rx * across, 27, rw.z + cz * along + rz * across);
    const a = corner(-rw.length / 2, -30), b = corner(-rw.length / 2, 30);
    const c = corner(rw.length / 2, 30), d = corner(rw.length / 2, -30);
    if (!a || !b || !c || !d || a.d > 12000) continue;
    ctx.fillStyle = '#33383f';
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
    ctx.closePath(); ctx.fill();
    // Centreline dashes and edge lights that breathe at dusk.
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = Math.max(1, 3 * a.s);
    ctx.setLineDash([14 * a.s, 12 * a.s]);
    const m1 = corner(-rw.length / 2, 0), m2 = corner(rw.length / 2, 0);
    ctx.beginPath(); ctx.moveTo(m1.x, m1.y); ctx.lineTo(m2.x, m2.y); ctx.stroke();
    ctx.setLineDash([]);
    for (let t = -rw.length / 2; t <= rw.length / 2; t += 90) {
      for (const side of [-34, 34]) {
        const l = corner(t, side);
        if (!l) continue;
        const tw = 0.75 + 0.25 * Math.sin(time * 3 + t * 0.05);
        ctx.fillStyle = `rgba(255,214,120,${tw})`;
        ctx.beginPath(); ctx.arc(l.x, l.y, Math.max(1.4, 2.6 * l.s), 0, 7); ctx.fill();
      }
    }
    const label = cam.project(rw.x, 90, rw.z);
    if (label && label.d < 9000) {
      ctx.fillStyle = 'rgba(255,240,210,0.92)';
      ctx.font = `600 ${clamp(15 * label.s * 8, 11, 20)}px Georgia,serif`;
      ctx.textAlign = 'center';
      ctx.fillText(isl.name.toUpperCase(), label.x, label.y);
    }
  }
}

function drawGate(ctx, cam, target, time, kind) {
  if (!target) return;
  const c = cam.project(target.x, kind === 'drop' ? 30 : target.y, target.z);
  if (!c) return;
  const pulse = 1 + Math.sin(time * 3.2) * 0.05;
  if (kind === 'ring') {
    const r = target.r * c.s * pulse;
    const g = ctx.createRadialGradient(c.x, c.y, r * 0.7, c.x, c.y, r * 1.25);
    g.addColorStop(0, 'rgba(120,255,210,0)'); g.addColorStop(0.8, 'rgba(120,255,210,0.35)');
    g.addColorStop(1, 'rgba(120,255,210,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c.x, c.y, r * 1.25, 0, 7); ctx.fill();
    ctx.strokeStyle = '#7dffd4'; ctx.lineWidth = Math.max(2, 7 * c.s);
    ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = Math.max(1, 2.4 * c.s);
    ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, 7); ctx.stroke();
  } else {
    // Drop zone: lit circle on the ground with a beacon column.
    const r = target.r * c.s * pulse;
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = Math.max(2, 6 * c.s);
    ctx.beginPath(); ctx.ellipse(c.x, c.y, r, r * 0.34, 0, 0, 7); ctx.stroke();
    const bg = ctx.createLinearGradient(0, c.y - 260 * c.s * 8, 0, c.y);
    bg.addColorStop(0, 'rgba(255,209,102,0)'); bg.addColorStop(1, 'rgba(255,209,102,0.4)');
    ctx.fillStyle = bg;
    ctx.fillRect(c.x - Math.max(2, 9 * c.s), c.y - clamp(340 * c.s * 8, 30, 340), Math.max(4, 18 * c.s), clamp(340 * c.s * 8, 30, 340));
  }
  // Distance tag so the objective reads at a glance.
  ctx.fillStyle = 'rgba(10,16,38,0.72)';
  const label = `${(c.d / 1000).toFixed(1)} km`;
  ctx.font = '600 15px Georgia,serif'; ctx.textAlign = 'center';
  const w = ctx.measureText(label).width + 16;
  ctx.beginPath(); ctx.roundRect(c.x - w / 2, c.y - 58, w, 24, 6); ctx.fill();
  ctx.fillStyle = '#ffe9bd'; ctx.fillText(label, c.x, c.y - 41);
}

function drawClouds(ctx, p, cam, time) {
  for (let i = 0; i < 46; i++) {
    const seed = i * 137.5;
    const cx = ((seed * 91) % 26000) - 13000 + Math.round(p.x / 26000) * 26000 + time * 6;
    const cz = -((seed * 57) % 26000) + Math.round(p.z / 26000) * 26000;
    const cy = 620 + (i % 5) * 130;
    const q = cam.project(cx, cy, cz);
    if (!q || q.d > 13000) continue;
    const w = clamp(340 * q.s, 8, 340), h = w * 0.30;
    const g = ctx.createRadialGradient(q.x, q.y, 2, q.x, q.y, w / 2);
    g.addColorStop(0, 'rgba(255,214,190,0.55)'); g.addColorStop(1, 'rgba(255,190,180,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(q.x, q.y, w / 2, h / 2, 0, 0, 7); ctx.fill();
  }
}

// The courier plane, seen from behind-above: built fuselage, lit windows, spinning prop.
function drawPlane(ctx, p, time) {
  const cx = W / 2, cy = H * 0.60 + p.pitch * 130 + Math.sin(time * 7) * p.shake * 5;
  ctx.save();
  ctx.translate(cx + Math.sin(time * 31) * p.shake * 4, cy);
  ctx.rotate(-p.roll * 0.82);
  const s = 1.02;
  ctx.scale(s, s);
  // Soft shadow blob is skipped in chase view; instead a warm rim from the sun.
  // Tailplane and fin
  ctx.fillStyle = '#8c3b34';
  ctx.beginPath(); ctx.moveTo(-58, 34); ctx.lineTo(58, 34); ctx.lineTo(44, 46); ctx.lineTo(-44, 46); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a8453c';
  ctx.beginPath(); ctx.moveTo(-7, 40); ctx.lineTo(0, -6); ctx.lineTo(9, 40); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f4d58a'; ctx.fillRect(-2, 6, 4, 22);
  // Main wing with dihedral and navigation lights
  const wing = ctx.createLinearGradient(-190, 0, 190, 0);
  wing.addColorStop(0, '#7e332d'); wing.addColorStop(0.5, '#c05347'); wing.addColorStop(1, '#7e332d');
  ctx.fillStyle = wing;
  ctx.beginPath();
  ctx.moveTo(-196, -16); ctx.lineTo(-40, 2); ctx.lineTo(40, 2); ctx.lineTo(196, -16);
  ctx.lineTo(188, 4); ctx.lineTo(38, 18); ctx.lineTo(-38, 18); ctx.lineTo(-188, 4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(244,213,138,0.9)';
  ctx.fillRect(-150, -8, 66, 5); ctx.fillRect(84, -8, 66, 5);
  const blink = Math.sin(time * 6) > 0.55;
  ctx.fillStyle = '#ff4d4d'; ctx.beginPath(); ctx.arc(-194, -8, 4.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#39ff88'; ctx.beginPath(); ctx.arc(194, -8, 4.5, 0, 7); ctx.fill();
  if (blink) { ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 44, 4, 0, 7); ctx.fill(); }
  // Fuselage tapering to the tail, cream over oxblood
  const body = ctx.createLinearGradient(0, -34, 0, 52);
  body.addColorStop(0, '#f7ead2'); body.addColorStop(0.55, '#e8d3ae'); body.addColorStop(1, '#9c443b');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -40);
  ctx.bezierCurveTo(30, -34, 36, -6, 30, 16);
  ctx.bezierCurveTo(24, 36, 12, 48, 0, 52);
  ctx.bezierCurveTo(-12, 48, -24, 36, -30, 16);
  ctx.bezierCurveTo(-36, -6, -30, -34, 0, -40);
  ctx.closePath(); ctx.fill();
  // Canopy glass with dusk reflection
  const glass = ctx.createLinearGradient(-18, -34, 18, -2);
  glass.addColorStop(0, '#bfe6ff'); glass.addColorStop(0.5, '#3d6f9e'); glass.addColorStop(1, '#1d3557');
  ctx.fillStyle = glass;
  ctx.beginPath(); ctx.ellipse(0, -18, 17, 15, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(20,26,48,0.65)'; ctx.lineWidth = 2; ctx.stroke();
  // Cabin windows, lit warm
  ctx.fillStyle = '#ffd98a';
  for (const wx of [-24, 24]) for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.roundRect(wx - 4, -2 + i * 13, 8, 7, 3); ctx.fill();
  }
  // Propeller disc ahead of the nose
  ctx.save(); ctx.translate(0, -42); ctx.scale(1, 0.30);
  ctx.strokeStyle = `rgba(240,240,255,${0.16 + p.throttle * 0.22})`; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(0, 0, 56, 0, 7); ctx.stroke();
  ctx.rotate(p.prop);
  ctx.strokeStyle = 'rgba(30,30,40,0.75)'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(-54, 0); ctx.lineTo(54, 0); ctx.stroke();
  ctx.restore();
  ctx.restore();
}

export function renderScene(ctx, state) {
  const { plane: p, mission, time } = state;
  const cam = makeCamera(p);
  drawSky(ctx, p, time);
  drawTerrain(ctx, p, cam);
  drawRunways(ctx, cam, time);
  if (mission) drawGate(ctx, cam, mission.target, time, mission.kind);
  drawClouds(ctx, p, cam, time);
  drawPlane(ctx, p, time);
}

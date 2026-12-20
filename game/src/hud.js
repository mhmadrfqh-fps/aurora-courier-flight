// Cockpit instruments and mission readouts: altimeter, airspeed, heading tape,
// attitude ball, fuel and hull gauges, throttle quadrant and the mail manifest.
import { KT, FT, headingDeg } from './flight.js';
import { compassName, terrainHeight } from './world.js';

const W = 1280, H = 720;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function gauge(ctx, x, y, r, label, valueText, frac, danger) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7);
  ctx.fillStyle = 'rgba(12,16,34,0.88)'; ctx.fill();
  ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 2.5; ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + i / 10 * Math.PI * 1.5;
    ctx.strokeStyle = i % 5 === 0 ? '#ffe9bd' : 'rgba(255,233,189,0.45)';
    ctx.lineWidth = i % 5 === 0 ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - 9), y + Math.sin(a) * (r - 9));
    ctx.lineTo(x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3));
    ctx.stroke();
  }
  const na = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = danger ? '#ff5a4d' : '#ffd166'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(na) * (r - 13), y + Math.sin(na) * (r - 13)); ctx.stroke();
  ctx.fillStyle = '#e8d3ae'; ctx.beginPath(); ctx.arc(x, y, 4.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffe9bd'; ctx.textAlign = 'center';
  ctx.font = '700 17px Georgia,serif'; ctx.fillText(valueText, x, y + r * 0.52);
  ctx.font = '600 10px Georgia,serif'; ctx.fillStyle = 'rgba(255,233,189,0.75)';
  ctx.fillText(label, x, y + r * 0.52 + 14);
  ctx.restore();
}

function attitudeBall(ctx, x, y, r, p) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.clip();
  ctx.translate(x, y); ctx.rotate(p.roll);
  const off = p.pitch * r * 1.5;
  ctx.fillStyle = '#4a7fb5'; ctx.fillRect(-r * 1.6, -r * 1.6 + off, r * 3.2, r * 1.6);
  ctx.fillStyle = '#7a5a38'; ctx.fillRect(-r * 1.6, off, r * 3.2, r * 1.6);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-r * 1.6, off); ctx.lineTo(r * 1.6, off); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.62, y); ctx.lineTo(x - r * 0.2, y); ctx.lineTo(x, y + 7);
  ctx.lineTo(x + r * 0.2, y); ctx.lineTo(x + r * 0.62, y); ctx.stroke();
}

function headingTape(ctx, p) {
  const deg = headingDeg(p);
  const x0 = W / 2 - 210, y0 = 36, w = 420;
  ctx.fillStyle = 'rgba(12,16,34,0.78)';
  ctx.beginPath(); ctx.roundRect(x0, y0, w, 40, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(201,168,106,0.8)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 15) {
    const hd = ((deg + d) % 360 + 360) % 360;
    const x = W / 2 + d * 3.4;
    ctx.strokeStyle = 'rgba(255,233,189,0.6)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x, y0 + 26); ctx.lineTo(x, y0 + 36); ctx.stroke();
    ctx.fillStyle = '#ffe9bd'; ctx.font = '600 13px Georgia,serif';
    ctx.fillText(hd % 90 === 0 ? compassName(hd) : String(Math.round(hd / 10)).padStart(2, '0'), x, y0 + 20);
  }
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.moveTo(W / 2 - 7, y0 + 40); ctx.lineTo(W / 2 + 7, y0 + 40); ctx.lineTo(W / 2, y0 + 50);
  ctx.closePath(); ctx.fill();
  ctx.font = '700 16px Georgia,serif';
  ctx.fillText(`${compassName(deg)} ${String(Math.round(deg)).padStart(3, '0')}°`, W / 2, y0 - 8 + 16);
}

function bar(ctx, x, y, w, label, frac, color) {
  ctx.fillStyle = 'rgba(12,16,34,0.8)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 22, 6); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x + 3, y + 3, (w - 6) * clamp(frac, 0, 1), 16, 4); ctx.fill();
  ctx.fillStyle = '#fff7e6'; ctx.font = '700 12px Georgia,serif'; ctx.textAlign = 'left';
  ctx.fillText(`${label} ${Math.round(frac * 100)}%`, x + 9, y + 15);
}

export function drawHud(ctx, state) {
  const { plane: p, mission, missionIndex, missionCount, score, message, time } = state;
  const kt = p.speed * KT;
  const altFt = Math.max(0, p.y * FT);
  const aglFt = Math.max(0, (p.y - Math.max(terrainHeight(p.x, p.z), 0)) * FT);

  headingTape(ctx, p);

  // Instrument panel across the bottom, lit like a dusk cockpit.
  const panel = ctx.createLinearGradient(0, H - 148, 0, H);
  panel.addColorStop(0, 'rgba(24,20,34,0.92)'); panel.addColorStop(1, 'rgba(10,10,20,0.97)');
  ctx.fillStyle = panel; ctx.fillRect(0, H - 148, W, 148);
  ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, H - 148); ctx.lineTo(W, H - 148); ctx.stroke();

  gauge(ctx, 120, H - 74, 58, 'AIRSPEED KT', String(Math.round(kt)), kt / 160, kt < 52 && p.airborne);
  attitudeBall(ctx, 268, H - 74, 56, p);
  gauge(ctx, 416, H - 74, 58, 'ALTITUDE FT', String(Math.round(altFt)), (altFt % 1000) / 1000, false);
  gauge(ctx, 560, H - 74, 58, 'VERT FT/MIN', String(Math.round(p.vy * FT * 60 / 100) * 100), 0.5 + p.vy / 24, p.vy < -6);

  // Throttle quadrant
  const tx = 700, ty = H - 128;
  ctx.fillStyle = 'rgba(255,233,189,0.14)';
  ctx.beginPath(); ctx.roundRect(tx, ty, 26, 108, 8); ctx.fill();
  ctx.fillStyle = '#ffd166';
  const knobY = ty + 100 - p.throttle * 92;
  ctx.beginPath(); ctx.roundRect(tx - 7, knobY - 9, 40, 18, 6); ctx.fill();
  ctx.fillStyle = '#ffe9bd'; ctx.font = '600 11px Georgia,serif'; ctx.textAlign = 'center';
  ctx.fillText('THR', tx + 13, ty - 8);
  ctx.fillText(`${Math.round(p.throttle * 100)}%`, tx + 13, ty + 126);

  bar(ctx, 770, H - 126, 210, 'FUEL', p.fuel / 100, p.fuel < 22 ? '#ff5a4d' : '#e8a33d');
  bar(ctx, 770, H - 94, 210, 'HULL', p.hull / 100, p.hull < 35 ? '#ff5a4d' : '#58b368');
  ctx.fillStyle = '#ffe9bd'; ctx.font = '600 14px Georgia,serif'; ctx.textAlign = 'left';
  ctx.fillText(`AGL ${Math.round(aglFt)} ft`, 770, H - 48);
  ctx.fillText(`SCORE ${score}`, 770, H - 24);

  // Mail manifest: the current leg, always readable.
  ctx.fillStyle = 'rgba(12,16,34,0.82)';
  ctx.beginPath(); ctx.roundRect(W - 392, 26, 366, 96, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(201,168,106,0.85)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#ffd166'; ctx.font = '700 13px Georgia,serif'; ctx.textAlign = 'left';
  ctx.fillText(`MAIL RUN — LEG ${Math.min(missionIndex + 1, missionCount)} OF ${missionCount}`, W - 372, 52);
  ctx.fillStyle = '#fff7e6'; ctx.font = '700 19px Georgia,serif';
  ctx.fillText(mission ? mission.title : 'Route complete', W - 372, 80);
  ctx.fillStyle = 'rgba(255,247,230,0.82)'; ctx.font = '14px Georgia,serif';
  ctx.fillText(mission ? mission.detail : 'The archipelago thanks you.', W - 372, 104);

  if (p.stall > 0.25 && Math.sin(time * 9) > -0.2) {
    ctx.fillStyle = 'rgba(160,20,16,0.88)';
    ctx.beginPath(); ctx.roundRect(W / 2 - 110, 96, 220, 42, 8); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '700 24px Georgia,serif'; ctx.textAlign = 'center';
    ctx.fillText('STALL', W / 2, 125);
  }
  if (p.fuel < 22 && p.fuel > 0 && Math.sin(time * 5) > 0) {
    ctx.fillStyle = '#ffb84d'; ctx.font = '700 18px Georgia,serif'; ctx.textAlign = 'center';
    ctx.fillText('LOW FUEL — land at a lit runway to refuel (L)', W / 2, 160);
  }
  if (message) {
    ctx.fillStyle = 'rgba(12,16,34,0.85)';
    ctx.font = '700 22px Georgia,serif'; ctx.textAlign = 'center';
    const w = ctx.measureText(message).width + 44;
    ctx.beginPath(); ctx.roundRect(W / 2 - w / 2, 186, w, 46, 10); ctx.fill();
    ctx.fillStyle = '#ffe9bd'; ctx.fillText(message, W / 2, 217);
  }
}

export function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(8,10,28,0.45)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166'; ctx.font = '600 20px Georgia,serif';
  ctx.fillText('THE ARCHIPELAGO MAIL RUN', W / 2, 150);
  ctx.fillStyle = '#fff7e6'; ctx.font = '700 92px Georgia,serif';
  ctx.fillText('AURORA COURIER', W / 2, 242);
  ctx.font = 'italic 23px Georgia,serif'; ctx.fillStyle = '#ffe9bd';
  ctx.fillText('One little plane, six legs, dusk coming on. Deliver the mail before the aurora fades.', W / 2, 288);
  const lines = [
    'Shift / Ctrl — throttle      S / W or ↑ / ↓ — pitch      A / D or ← / → — bank',
    'Mouse drag — stick (hold and move)      Space — drop the mail      L — refuel & repair on a runway',
    'C — camera nudge      R — restart the sortie      P — pause',
  ];
  ctx.font = '19px Georgia,serif'; ctx.fillStyle = '#fff7e6';
  lines.forEach((l, i) => ctx.fillText(l, W / 2, 372 + i * 34));
  if (Math.sin(state.time * 3.4) > -0.35) {
    ctx.fillStyle = '#7dffd4'; ctx.font = '700 30px Georgia,serif';
    ctx.fillText('Press Enter or click to fly', W / 2, 540);
  }
  ctx.font = '15px Georgia,serif'; ctx.fillStyle = 'rgba(255,247,230,0.75)';
  ctx.fillText('Best score is kept on this machine. Mind your fuel: the northern legs are long.', W / 2, 592);
}

export function drawEnd(ctx, state) {
  ctx.fillStyle = 'rgba(8,10,28,0.58)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = state.won ? '#7dffd4' : '#ff8a7a';
  ctx.font = '700 64px Georgia,serif';
  ctx.fillText(state.won ? 'MAIL DELIVERED' : 'SORTIE OVER', W / 2, 250);
  ctx.fillStyle = '#fff7e6'; ctx.font = '23px Georgia,serif';
  ctx.fillText(state.endReason, W / 2, 302);
  ctx.font = '700 30px Georgia,serif'; ctx.fillStyle = '#ffd166';
  ctx.fillText(`Score ${state.score}   ·   Best ${state.best}`, W / 2, 362);
  ctx.font = '19px Georgia,serif'; ctx.fillStyle = '#ffe9bd';
  ctx.fillText(`Legs flown ${state.missionIndex} of ${state.missionCount} · Fuel left ${Math.round(state.plane.fuel)}% · Hull ${Math.round(state.plane.hull)}%`, W / 2, 404);
  if (Math.sin(state.time * 3.4) > -0.35) {
    ctx.fillStyle = '#7dffd4'; ctx.font = '700 26px Georgia,serif';
    ctx.fillText('Press R to fly the route again', W / 2, 486);
  }
}

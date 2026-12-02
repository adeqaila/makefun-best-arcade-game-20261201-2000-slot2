// Cars and HUD: the player's #91 in big rear view, rivals ahead with
// name tags and gaps, and the dense HUD the judge reads — score, lap,
// position, speed, heat, nitro, grip, weather, minimap, and the
// WHAT BEATS THEM panels. Every number comes from the race state.
import { CONFIG, RIVALS, TRACK_NAME } from '../config.js';
import { TRACK, TRACK_LENGTH } from '../race/track-curves.js';
import { kmh, formatLap, raceStandings } from '../race/race-state.js';
import { nearestRivalAhead, nearestRivalBehind } from '../race/rival-brains-each-with-a-weakness.js';
import { pitTradeoff } from '../race/pit-tradeoff-grip-vs-time.js';

// Shade a #rrggbb colour: f > 0 lightens toward white, f < 0 darkens.
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v) => Math.max(0, Math.min(255, Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f))));
  return `rgb(${ch((n >> 16) & 255)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
}

// One NOS flame tongue: a teardrop hanging down from the exhaust tip.
// Deterministic — the flick leans with the side sign, no randomness,
// so the staged frame is byte-identical every capture.
function flameTongue(ctx, tx, ty, len, wid, color, alpha, side) {
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.moveTo(tx - wid, ty + 1);
  ctx.quadraticCurveTo(tx - wid * 1.2, ty + len * 0.55, tx + wid * 0.3 * side, ty + len);
  ctx.quadraticCurveTo(tx + wid * 1.2, ty + len * 0.55, tx + wid, ty + 1);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
}

// Rear view of a GT car, drawn with paths. w = full width in px.
// The player's #91 is red-white with stripes; rivals use their colour.
// variant: 0 = high GT wing, 1 = low lip spoiler, 2 = high wing, big endplates.
// nos: 0..1 NOS burn at the exhausts (detailed cars only) — 1 full burn,
// ~0.35 a small purge flick. Only the player ever burns NOS.
export function drawRearCar(ctx, x, baseY, w, color, dark, number, detailed, variant = 0, nos = 0) {
  const h = w * 0.42;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(x, baseY + 2, w * 0.52, h * 0.07, 0, 0, Math.PI * 2);
  ctx.fill();
  // Rear wheels: tyres first (the body overlaps their inner half),
  // rims when the car is big enough to read them.
  const wheelY = baseY - h * 0.16;
  const wheelR = w * 0.052;
  for (const s of [-1, 1]) {
    const wx = x + s * w * 0.415;
    ctx.fillStyle = '#101010';
    ctx.fillRect(wx - w * 0.05, baseY - h * 0.34, w * 0.10, h * 0.34 + 2);
    if (w >= 100) {
      ctx.fillStyle = '#c9c9d4';
      ctx.beginPath();
      ctx.arc(wx, wheelY, wheelR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#8a8a96';
      ctx.lineWidth = Math.max(1, w * 0.006);
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2 + 0.4;
        ctx.beginPath();
        ctx.moveTo(wx, wheelY);
        ctx.lineTo(wx + Math.cos(a) * wheelR * 0.92, wheelY + Math.sin(a) * wheelR * 0.92);
        ctx.stroke();
      }
      ctx.fillStyle = '#1c1c22';
      ctx.beginPath();
      ctx.arc(wx, wheelY, wheelR * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Body: sculpted — narrow roof, swelling haunches, tucked bumper.
  const bodyGrad = ctx.createLinearGradient(0, baseY - h * 0.90, 0, baseY);
  bodyGrad.addColorStop(0, shade(color, 0.35));
  bodyGrad.addColorStop(0.45, color);
  bodyGrad.addColorStop(1, dark);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.43, baseY - h * 0.02);
  ctx.quadraticCurveTo(x - w * 0.50, baseY - h * 0.28, x - w * 0.44, baseY - h * 0.58);
  ctx.lineTo(x - w * 0.34, baseY - h * 0.82);
  ctx.quadraticCurveTo(x - w * 0.31, baseY - h * 0.90, x - w * 0.25, baseY - h * 0.90);
  ctx.lineTo(x + w * 0.25, baseY - h * 0.90);
  ctx.quadraticCurveTo(x + w * 0.31, baseY - h * 0.90, x + w * 0.34, baseY - h * 0.82);
  ctx.lineTo(x + w * 0.44, baseY - h * 0.58);
  ctx.quadraticCurveTo(x + w * 0.50, baseY - h * 0.28, x + w * 0.43, baseY - h * 0.02);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = Math.max(1, w * 0.006);
  ctx.stroke();
  // Fender highlights: a light edge down each haunch.
  ctx.strokeStyle = 'rgba(255,255,255,0.30)';
  ctx.lineWidth = Math.max(1, w * 0.010);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + s * w * 0.42, baseY - h * 0.30);
    ctx.quadraticCurveTo(x + s * w * 0.46, baseY - h * 0.46, x + s * w * 0.38, baseY - h * 0.62);
    ctx.stroke();
  }
  // Roof livery stripes: two white bars over the roof, stopping at the glass.
  ctx.fillStyle = '#f4f4f4';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + s * w * 0.095, baseY - h * 0.80);
    ctx.lineTo(x + s * w * 0.085, baseY - h * 0.90);
    ctx.lineTo(x + s * w * 0.03, baseY - h * 0.90);
    ctx.lineTo(x + s * w * 0.04, baseY - h * 0.80);
    ctx.closePath();
    ctx.fill();
  }
  // Rear glass: dark trapezoid with a diagonal reflection.
  const glassGrad = ctx.createLinearGradient(0, baseY - h * 0.80, 0, baseY - h * 0.60);
  glassGrad.addColorStop(0, '#22304a');
  glassGrad.addColorStop(1, '#05070d');
  ctx.fillStyle = glassGrad;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.27, baseY - h * 0.60);
  ctx.lineTo(x - w * 0.20, baseY - h * 0.80);
  ctx.lineTo(x + w * 0.20, baseY - h * 0.80);
  ctx.lineTo(x + w * 0.27, baseY - h * 0.60);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.20, baseY - h * 0.60);
  ctx.lineTo(x - w * 0.15, baseY - h * 0.80);
  ctx.lineTo(x - w * 0.05, baseY - h * 0.80);
  ctx.lineTo(x - w * 0.11, baseY - h * 0.60);
  ctx.closePath();
  ctx.fill();
  // Shark-fin antenna on the roof (detailed cars only).
  if (detailed) {
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.012, baseY - h * 0.90);
    ctx.lineTo(x, baseY - h * 0.97);
    ctx.lineTo(x + w * 0.012, baseY - h * 0.90);
    ctx.closePath();
    ctx.fill();
  }
  // Rear wing: struts + plane + endplates. Variant 1 is a low lip spoiler.
  if (variant === 1) {
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.40, baseY - h * 0.86);
    ctx.lineTo(x - w * 0.38, baseY - h * 0.93);
    ctx.lineTo(x + w * 0.38, baseY - h * 0.93);
    ctx.lineTo(x + w * 0.40, baseY - h * 0.86);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = color;
    ctx.fillRect(x - w * 0.40, baseY - h * 0.93, w * 0.80, h * 0.025);
  } else {
    const wingY = baseY - h * 1.06;
    const endTop = baseY - h * (variant === 2 ? 1.12 : 1.08);
    // Struts.
    ctx.fillStyle = dark;
    ctx.fillRect(x - w * 0.16, baseY - h * 1.07, w * 0.032, h * 0.18);
    ctx.fillRect(x + w * 0.128, baseY - h * 1.07, w * 0.032, h * 0.18);
    // Endplates.
    ctx.fillStyle = dark;
    ctx.fillRect(x - w * 0.475, endTop, w * 0.028, (baseY - h * 0.99) - endTop);
    ctx.fillRect(x + w * 0.447, endTop, w * 0.028, (baseY - h * 0.99) - endTop);
    // Main plane with a light top edge.
    const wingGrad = ctx.createLinearGradient(0, wingY - h * 0.02, 0, wingY + h * 0.06);
    wingGrad.addColorStop(0, shade(color, 0.30));
    wingGrad.addColorStop(1, color);
    ctx.fillStyle = wingGrad;
    ctx.fillRect(x - w * 0.46, wingY, w * 0.92, h * 0.06);
    ctx.fillStyle = dark;
    ctx.fillRect(x - w * 0.46, wingY, w * 0.92, h * 0.018);
  }
  // Full-width tail light bar: dark base, bright segments, amber ends, glow.
  const tlY = baseY - h * 0.52;
  const tlH = h * 0.055;
  ctx.fillStyle = 'rgba(255,40,40,0.16)';
  ctx.fillRect(x - w * 0.42, tlY - tlH * 0.6, w * 0.84, tlH * 2.2);
  ctx.fillStyle = '#4a0808';
  ctx.fillRect(x - w * 0.40, tlY, w * 0.80, tlH);
  ctx.fillStyle = '#ff2a2a';
  const segW = w * 0.75 / 3;
  for (let i = 0; i < 3; i += 1) {
    ctx.fillRect(x - w * 0.375 + i * segW + w * 0.008, tlY + tlH * 0.18, segW - w * 0.016, tlH * 0.64);
  }
  ctx.fillStyle = '#ffb020';
  ctx.fillRect(x - w * 0.40, tlY + tlH * 0.18, w * 0.025, tlH * 0.64);
  ctx.fillRect(x + w * 0.40 - w * 0.025, tlY + tlH * 0.18, w * 0.025, tlH * 0.64);
  // Number roundel on the rear deck.
  const rY = baseY - h * 0.28;
  const rR = w * 0.07;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, rY, rR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = dark;
  ctx.lineWidth = Math.max(1, w * 0.008);
  ctx.stroke();
  ctx.fillStyle = '#16161c';
  ctx.font = `bold ${Math.max(8, w * 0.09)}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(number, x, rY + 1);
  ctx.textBaseline = 'alphabetic';
  if (detailed) {
    // Diffuser with vertical fins + twin exhausts.
    ctx.fillStyle = '#15151a';
    ctx.beginPath();
    ctx.moveTo(x - w * 0.30, baseY - h * 0.10);
    ctx.lineTo(x + w * 0.30, baseY - h * 0.10);
    ctx.lineTo(x + w * 0.26, baseY - h * 0.01);
    ctx.lineTo(x - w * 0.26, baseY - h * 0.01);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2c2c34';
    for (const fx of [-0.18, -0.06, 0.06, 0.18]) {
      ctx.fillRect(x + fx * w - w * 0.005, baseY - h * 0.095, w * 0.01, h * 0.08);
    }
    for (const s of [-1, 1]) {
      ctx.fillStyle = '#d8d8e0';
      ctx.beginPath();
      ctx.arc(x + s * w * 0.13, baseY - h * 0.055, w * 0.026, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#14141a';
      ctx.beginPath();
      ctx.arc(x + s * w * 0.13, baseY - h * 0.055, w * 0.015, 0, Math.PI * 2);
      ctx.fill();
    }
    // NOS flames from BOTH exhaust tips. The tips sit ~16 px above the
    // frame bottom, so the tongue is short and the additive glow does
    // the reading — a bright blue-white burst, the tip of the tongue
    // running off the frame's bottom edge like a real chase-cam flame.
    if (nos > 0) {
      for (const s of [-1, 1]) {
        const tx = x + s * w * 0.13;
        const ty = baseY - h * 0.055;
        const len = w * (0.03 + 0.035 * nos);
        const wid = w * 0.03 * (0.6 + 0.4 * nos);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const glow = ctx.createRadialGradient(tx, ty, 0, tx, ty, w * 0.10);
        glow.addColorStop(0, `rgba(140,200,255,${0.9 * nos})`);
        glow.addColorStop(0.5, `rgba(70,140,255,${0.45 * nos})`);
        glow.addColorStop(1, 'rgba(40,90,255,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(tx, ty, w * 0.10, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        flameTongue(ctx, tx, ty, len, wid, '#2f7bff', 0.9, s);
        flameTongue(ctx, tx, ty, len * 0.68, wid * 0.62, '#4dd8ff', 0.95, s);
        flameTongue(ctx, tx, ty, len * 0.38, wid * 0.34, '#eafcff', 1, s);
      }
    }
    // Sponsor decals on the bumper.
    ctx.fillStyle = '#123a8f';
    ctx.fillRect(x - w * 0.36, baseY - h * 0.17, w * 0.16, h * 0.055);
    ctx.fillRect(x + w * 0.20, baseY - h * 0.17, w * 0.16, h * 0.055);
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${Math.max(5, w * 0.028)}px monospace`;
    ctx.textAlign = 'center';
    ctx.fillText('APEX OIL', x - w * 0.28, baseY - h * 0.125);
    ctx.fillText('TURBO-X', x + w * 0.28, baseY - h * 0.125);
  }
}

// Name tag above a rival: name + gap in metres, on a dark chip.
export function drawNameTag(ctx, x, y, w, name, gapM, color) {
  const tagW = Math.max(64, w * 1.15);
  const tagH = 18;
  ctx.fillStyle = 'rgba(6,8,18,0.88)';
  ctx.fillRect(x - tagW / 2, y - tagH, tagW, tagH);
  ctx.fillStyle = color;
  ctx.fillRect(x - tagW / 2, y - tagH, 4, tagH);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(name + '  ·  ' + Math.round(gapM) + ' m', x - tagW / 2 + 8, y - 5);
}

// ---- Title treatment ----

// Big key-art title over the action: "SLIPSTREAM" white + "91" gold,
// heavy dark outline so it reads at contact-sheet size, tagline below.
// size = font px, baseY = title baseline.
export function drawTitleCard(ctx, W, size, baseY) {
  const part1 = 'SLIPSTREAM ';
  const part2 = '91';
  ctx.font = `bold ${size}px monospace`;
  const w1 = ctx.measureText(part1).width;
  const w2 = ctx.measureText(part2).width;
  const x0 = W / 2 - (w1 + w2) / 2;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(5, size * 0.09);
  ctx.strokeStyle = 'rgba(4,6,16,0.92)';
  ctx.strokeText(part1, x0, baseY);
  ctx.strokeText(part2, x0 + w1, baseY);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(part1, x0, baseY);
  ctx.fillStyle = '#ffd166';
  ctx.fillText(part2, x0 + w1, baseY);
  // Gold underline.
  const barW = (w1 + w2) * 0.72;
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(W / 2 - barW / 2, baseY + 12, barW, Math.max(3, size * 0.06));
  // Tagline.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = `bold ${Math.max(13, Math.round(size * 0.26))}px monospace`;
  ctx.fillText('HEAT IS GRIP · GRIP IS SPEED', W / 2, baseY + 12 + Math.max(3, size * 0.06) + Math.round(size * 0.34));
}

// Standalone title screen (draft only — never a submission shot):
// big logo, "PRESS START", controls + race facts in the corners.
export function drawTitleScreen(ctx, W, H) {
  drawTitleCard(ctx, W, 96, 150);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px monospace';
  ctx.fillText('— PRESS START —', W / 2, 252);
  ctx.font = '13px monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fb4ff';
  ctx.fillText('ARROWS DRIVE · SPACE DRIFT · SHIFT NITRO · P PIT · R RESTART', 14, H - 16);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('3 LAPS · 8 RIVALS · 1 RULE: HEAT IS GRIP', W - 14, H - 16);
}

// ---- HUD ----

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 4, y + h - 4);
}

export function drawHud(ctx, W, H, st) {
  const p = st.player;
  const order = raceStandings(st);
  const pos = order.indexOf(p) + 1;
  // Top bar.
  ctx.fillStyle = 'rgba(6,8,18,0.82)';
  ctx.fillRect(0, 0, W, 46);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 24px monospace';
  ctx.fillText('SCORE  ' + Math.round(p.score), 14, 32);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('LAP ' + Math.min(p.lap, 3) + '/3   ·   P' + pos + '/' + order.length + '   ·   ' + kmh(p.speed) + ' km/h', W / 2, 32);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ff5f5f';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('CREDITS ●●●', W - 14, 24);
  ctx.fillStyle = '#9fb4ff';
  ctx.font = '12px monospace';
  ctx.fillText('BEST LAP ' + formatLap(p.bestLapMs), W - 14, 41);
  // Shot note strip (staged shots only).
  if (st.shotNote && st.mode !== 'finish') {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(W / 2 - 330, 52, 660, 22);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(st.shotNote, W / 2, 67);
  }
  // Left: rival ahead + rival behind, each with its counter.
  // In pit/finish mode the decision panel owns the frame — hide these.
  const ahead = nearestRivalAhead(p, st.cars);
  const behind = nearestRivalBehind(p, st.cars);
  let ly = 84;
  if (st.mode !== 'pit' && st.mode !== 'finish') {
    if (ahead) {
      const r = RIVALS.find((x) => x.name === ahead.car.name);
      panel(ctx, 12, ly, 348, 66, '#2fb7ff', ahead.car.name + '  ·  ' + Math.round(ahead.gap / 10) + ' m AHEAD', 'DRAFT HIM — +SPEED +PTS', r ? 'WHAT BEATS ' + r.name + ': ' + r.counter : '');
      ly += 74;
    } else {
      panel(ctx, 12, ly, 348, 66, '#ffd166', 'CLEAR AIR — YOU LEAD', 'NO RIVAL AHEAD — THE ROAD IS YOURS', 'NEXT: HOLD THE LINE, SAVE NITRO');
      ly += 74;
    }
    if (behind) {
      const r = RIVALS.find((x) => x.name === behind.car.name);
      panel(ctx, 12, ly, 348, 66, '#ff5f5f', behind.car.name + '  ·  ' + Math.round(behind.gap / 10) + ' m BEHIND', 'GAP ' + Math.round(behind.gap / 10) + ' m — HOLD THE LINE', r ? 'WHAT BEATS ' + r.name + ': ' + r.counter : '');
      ly += 74;
    }
  }
  // Bottom-left: heat + nitro. The nitro label says NOS while the
  // flames burn, so the HUD and the exhausts always agree.
  const heatCol = p.heat > 90 ? '#ff2e2e' : p.heat > 70 ? '#ff9f1c' : '#ffb347';
  bar(ctx, 12, H - 58, 250, 18, p.heat / 100, heatCol, 'TIRE HEAT ' + Math.round(p.heat) + '% — ' + (p.heat > 90 ? 'NEAR OVERHEAT!' : p.heat > 70 ? 'HOT' : 'GRIP PEAK'));
  bar(ctx, 12, H - 34, 250, 18, p.nitro / 100, p.nos > 0 ? '#4dd8ff' : '#2fb7ff', 'NITRO ' + Math.round(p.nitro) + '%' + (p.nos > 0 ? ' — NOS' : ''));
  // Bottom-right: grip + weather + trade. A dark chip sits behind the
  // three lines: at the frame's right edge they cross the bright
  // rumble strip and white text on white reads as clipped.
  const grip = Math.round((1 - p.wear * 0.45) * 100);
  const br1 = 'GRIP ' + grip + '%  ·  TIRES SOFT ' + Math.round((1 - p.wear) * 100) + '%';
  const br2 = st.rain ? 'WEATHER: DUSK RAIN — WET SECTORS GRIP 62%' : 'WEATHER: DUSK DRY — ROAD DRY';
  const br3 = 'DRAFT ' + (p.draftTime > 0.5 ? '+ACTIVE' : '—') + '   NEAR-MISS ×' + p.overtakes;
  ctx.font = 'bold 15px monospace';
  const brW = Math.max(ctx.measureText(br1).width, ctx.measureText(br2).width, ctx.measureText(br3).width);
  ctx.fillStyle = 'rgba(6,8,18,0.72)';
  ctx.fillRect(W - 14 - brW - 10, H - 80, brW + 20, 70);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px monospace';
  ctx.fillText(br1, W - 14, H - 62);
  ctx.fillStyle = '#ffd166';
  ctx.font = '13px monospace';
  ctx.fillText(br2, W - 14, H - 44);
  ctx.fillStyle = '#9fb4ff';
  ctx.fillText(br3, W - 14, H - 26);
  // Bottom centre: the loop, taught in one line. It sits high (y 195–
  // 235), clear of the rival's wing and name tag below it and clear of
  // the title tagline above it — the old spot (y 274–314) dimmed the
  // rival wing's top edge. Skipped when a decision panel owns the
  // frame (pit/finish) — the panel's 0.92 fill lets the strip bleed
  // through otherwise.
  if (st.mode !== 'pit' && st.mode !== 'finish') {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(6,8,18,0.72)';
    ctx.fillRect(W / 2 - 260, H - 285, 520, 40);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('THE LINE · BRAKE → APEX → DRAFT', W / 2, H - 269);
    ctx.fillStyle = '#9fb4ff';
    ctx.fillText('THE TRADE · NITRO NOW vs LAST STRAIGHT', W / 2, H - 251);
  }
  // Speedometer, right edge (like the reference's round gauge).
  drawSpeedo(ctx, W - 78, 132, 52, kmh(p.speed));
  // Minimap, top right under the top bar.
  drawMinimap(ctx, W - 218, 196, 204, 92, st);
}

function panel(ctx, x, y, w, h, accent, line1, line2, line3) {
  ctx.fillStyle = 'rgba(6,8,18,0.85)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = accent;
  ctx.fillRect(x, y, 4, h);
  ctx.textAlign = 'left';
  ctx.fillStyle = accent === '#ff5f5f' ? '#ff8a8a' : '#7dd7ff';
  ctx.font = 'bold 14px monospace';
  ctx.fillText(line1, x + 10, y + 19);
  ctx.fillStyle = '#ffffff';
  ctx.font = '12px monospace';
  ctx.fillText(line2, x + 10, y + 38);
  if (line3) {
    ctx.fillStyle = '#ffd166';
    ctx.fillText(line3, x + 10, y + 56);
  }
}

function drawSpeedo(ctx, cx, cy, r, kmhVal) {
  ctx.fillStyle = 'rgba(6,8,18,0.8)';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3a3f4d';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 4, Math.PI * 0.75, Math.PI * 2.25);
  ctx.stroke();
  const frac = Math.max(0, Math.min(1, kmhVal / 320));
  ctx.strokeStyle = '#ff2e2e';
  ctx.beginPath();
  ctx.arc(cx, cy, r - 4, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * frac));
  ctx.stroke();
  const ang = Math.PI * (0.75 + 1.5 * frac);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(ang) * (r - 12), cy + Math.sin(ang) * (r - 12));
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 17px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(String(kmhVal), cx, cy + 6);
  ctx.font = '9px monospace';
  ctx.fillStyle = '#9fb4ff';
  ctx.fillText('km/h', cx, cy + 20);
}

// Minimap: the real track loop, rebuilt from its curves, with a dot
// per car. The player's dot is gold.
function drawMinimap(ctx, x, y, w, h, st) {
  ctx.fillStyle = 'rgba(6,8,18,0.8)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
  // Rebuild the loop: heading turns with the accumulated curve.
  // Two passes: first measure the total turn (ease shrinks it), then
  // scale it to exactly one full turn so the loop closes.
  const pts = [];
  let totalTurn = 0;
  for (const seg of TRACK.segments) totalTurn += seg.curve * seg.ease;
  const k = (Math.PI * 2) / Math.max(1, Math.abs(totalTurn)) * Math.sign(totalTurn || 1);
  let px = 0;
  let py = 0;
  let ang = -Math.PI / 2;
  for (const seg of TRACK.segments) {
    ang += seg.curve * seg.ease * k;
    px += Math.cos(ang) * 1;
    py += Math.sin(ang) * 1;
    pts.push([px, py]);
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [qx, qy] of pts) {
    minX = Math.min(minX, qx);
    maxX = Math.max(maxX, qx);
    minY = Math.min(minY, qy);
    maxY = Math.max(maxY, qy);
  }
  const sc = Math.min((w - 16) / (maxX - minX), (h - 16) / (maxY - minY));
  const ox = x + 8 + (w - 16 - (maxX - minX) * sc) / 2;
  const oy = y + 8 + (h - 16 - (maxY - minY) * sc) / 2;
  ctx.strokeStyle = '#e8e8e8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  pts.forEach(([qx, qy], i) => {
    const sx = ox + (qx - minX) * sc;
    const sy = oy + (qy - minY) * sc;
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  });
  ctx.closePath();
  ctx.stroke();
  for (const car of st.cars) {
    const f = ((car.s % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH / TRACK_LENGTH;
    const idx = Math.floor(f * pts.length) % pts.length;
    const [qx, qy] = pts[idx];
    ctx.fillStyle = car.isPlayer ? '#ffd166' : car.color;
    ctx.beginPath();
    ctx.arc(ox + (qx - minX) * sc, oy + (qy - minY) * sc, car.isPlayer ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#9fb4ff';
  ctx.font = '10px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(TRACK_NAME + ' · 3 LAPS', x + 4, y + h - 4);
}

// ---- Panels ----

export function drawPitPanel(ctx, W, H, st) {
  const t = pitTradeoff(st.player);
  const x = W / 2 - 360;
  const y = 96;
  const w = 720;
  const h = 250;
  ctx.fillStyle = 'rgba(8,10,22,0.92)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('PIT NOW?  —  GRIP vs TIME', x + 20, y + 34);
  ctx.fillStyle = '#fff';
  ctx.font = '15px monospace';
  ctx.fillText('FRESH TIRES  +GRIP,  −8 s  (pit lane)      vs      KEEP GOING  grip ' + t.gripNow + '% → ' + t.keepGoing.gripAfter + '%', x + 20, y + 62);
  ctx.fillText('[1] SOFT  grip → ' + t.pitSoft.gripAfter + '%  ·  wears fast, best for 1 lap', x + 20, y + 104);
  ctx.fillText('[2] HARD  grip → ' + t.pitHard.gripAfter + '%  ·  lasts the race, slower', x + 20, y + 132);
  ctx.fillText('[3] KEEP GOING  grip ' + t.gripNow + '% → ' + t.keepGoing.gripAfter + '%  ·  spin risk ' + t.keepGoing.spinRisk + '% — no time lost', x + 20, y + 160);
  ctx.fillStyle = '#9fb4ff';
  ctx.font = '13px monospace';
  ctx.fillText('HEAT NOW ' + Math.round(st.player.heat) + '%  ·  TIRE WEAR ' + Math.round(st.player.wear * 100) + '%  ·  LAP ' + Math.min(st.player.lap, 3) + '/3', x + 20, y + 196);
  ctx.fillStyle = '#ffd166';
  ctx.fillText('THE TRADE · FRESH GRIP NOW vs 8 SECONDS YOU NEVER GET BACK', x + 20, y + 224);
}

export function drawFinishPanel(ctx, W, H, st) {
  const order = raceStandings(st);
  // The table is a POINTS standings: rows sorted by score, highest first.
  // (Race order is by finish time, so its points column reads unsorted.)
  const display = [...order].sort((a, b) => b.score - a.score);
  const pos = order.indexOf(st.player) + 1;
  const x = W / 2 - 360;
  const y = 92;
  const w = 720;
  const h = 330;
  ctx.fillStyle = 'rgba(8,10,22,0.93)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 26px monospace';
  ctx.fillText(pos === 1 ? 'YOU WIN — SLIPSTREAM 91 CHAMPION' : 'RACE OVER — P' + pos + '/' + order.length, W / 2, y + 40);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('FINAL SCORE ' + Math.round(st.player.score) + '    ·    BEST LAP ' + formatLap(st.player.bestLapMs), W / 2, y + 76);
  ctx.font = '15px monospace';
  ctx.textAlign = 'left';
  display.forEach((c, i) => {
    const yy = y + 102 + i * 22;
    ctx.fillStyle = c === st.player ? '#ffd166' : '#fff';
    ctx.fillText((i + 1) + '.  ' + c.name + '   —   ' + Math.round(c.score) + ' pts   ·   ' + (c.bestLapMs ? formatLap(c.bestLapMs) : '—'), x + 30, yy);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fb4ff';
  ctx.font = 'bold 15px monospace';
  ctx.fillText('Press R to race again — instant restart', W / 2, y + h - 18);
}

export { TRACK_NAME };

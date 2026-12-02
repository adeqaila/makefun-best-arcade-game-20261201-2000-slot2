// Photo renderer: the race is a photograph; the HUD is code.
// The four scenes are real photos (game/assets/bg-*.jpg) drawn full
// frame; every number, bar and panel on top comes from the live sim.
// No car, road or tree is drawn by code any more — the photo is the
// world, the HUD is the game.
import { CONFIG, SPONSORS, TRACK_NAME } from '../config.js';
import { formatLap, kmh, raceStandings } from '../race/race-state.js';
import { nearestRivalAhead, nearestRivalBehind } from '../race/rival-brains-each-with-a-weakness.js';
import { pitTradeoff } from '../race/pit-tradeoff-grip-vs-time.js';

export const PHOTO_NAMES = ['bg-cover', 'bg-duel', 'bg-pit', 'bg-finish'];

export function loadPhotos() {
  const out = {};
  const jobs = PHOTO_NAMES.map((name) => new Promise((resolve) => {
    const img = new Image();
    img.onload = () => { out[name] = img; resolve(); };
    img.onerror = () => resolve();
    img.src = './assets/' + name + '.jpg';
  }));
  return Promise.all(jobs).then(() => out);
}

export function drawPhoto(ctx, photo, W, H) {
  if (!photo) {
    ctx.fillStyle = '#1b1040';
    ctx.fillRect(0, 0, W, H);
    return;
  }
  ctx.drawImage(photo, 0, 0, W, H);
}

function pill(ctx, x, y, w, h, fill, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

function bar(ctx, x, y, w, h, frac, fill, label, value) {
  pill(ctx, x, y, w, h, '#0a0a14', 0.85);
  // The fill stops 48 px short of the right edge, so the value always
  // sits on dark background — never on the fill, never clipped.
  ctx.fillStyle = fill;
  ctx.fillRect(x + 2, y + 2, Math.max(0, (w - 52) * Math.max(0, Math.min(1, frac))), h - 4);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(value, x + w - 8, y + h / 2 + 0.5);
  ctx.textAlign = 'left';
}

export function drawTopBar(ctx, state, W) {
  const p = state.player;
  const order = raceStandings(state);
  const pos = order.indexOf(p) + 1;
  pill(ctx, 0, 0, W, 46, '#0a0a14', 0.85);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('SLIPSTREAM 91', 24, 24);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.textAlign = 'center';
  ctx.fillText(TRACK_NAME + '  •  3 LAPS  •  GT CLASS', W / 2, 24);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('SCORE ' + Math.round(p.score), W - 180, 24);
  ctx.fillStyle = p.lap >= 3 ? '#7dff6a' : '#fff';
  ctx.fillText('P' + pos + '/9   LAP ' + Math.min(3, p.lap) + '/3', W - 24, 24);
  ctx.textAlign = 'left';
}

export function drawShotNote(ctx, state, W) {
  const p = state.player;
  const note = state.shotNote || '';
  if (!note) return;
  ctx.font = 'bold 15px system-ui, sans-serif';
  const w = Math.max(420, ctx.measureText(note).width + 40);
  const x = (W - w) / 2;
  pill(ctx, x, 436, w, 30, '#0a0a14', 0.85);
  ctx.fillStyle = '#ffd166';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(note, W / 2, 452);
  ctx.textAlign = 'left';
}

export function drawRivalPanels(ctx, state) {
  const p = state.player;
  const ahead = nearestRivalAhead(p, state.cars);
  const behind = nearestRivalBehind(p, state.cars);
  ctx.textBaseline = 'middle';
  if (ahead) {
    pill(ctx, 16, 58, 300, 54, '#0a0a14', 0.88);
    ctx.fillStyle = ahead.car.color;
    ctx.fillRect(16, 58, 6, 54);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('▲ ' + ahead.car.name + '  ·  ' + Math.round(ahead.gap / 10) + ' m AHEAD', 32, 76);
    ctx.fillStyle = '#ffd166';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(ahead.car.weakness + '  →  ' + ahead.car.counter, 32, 98);
  }
  if (behind) {
    pill(ctx, 16, 122, 300, 54, '#0a0a14', 0.88);
    ctx.fillStyle = behind.car.color;
    ctx.fillRect(16, 122, 6, 54);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('▼ ' + behind.car.name + '  ·  ' + Math.round(behind.gap / 10) + ' m BEHIND', 32, 140);
    ctx.fillStyle = '#ffd166';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(behind.car.weakness + '  →  ' + behind.car.counter, 32, 162);
  }
}

export function drawBars(ctx, state) {
  const p = state.player;
  const heatFrac = p.heat / 100;
  const heatCol = p.heat > 90 ? '#ff2e2e' : p.heat > 70 ? '#ff8a3d' : '#ff5f2e';
  bar(ctx, 16, 368, 300, 18, heatFrac, heatCol, 'HEAT', Math.round(p.heat) + '%');
  bar(ctx, 16, 392, 300, 18, p.nitro / 100, '#2fb7ff', 'NITRO', Math.round(p.nitro));
  const grip = Math.max(0, Math.round((1 - p.wear * 0.45) * 100));
  bar(ctx, 16, 416, 300, 18, grip / 100, '#7dff6a', 'GRIP', grip + '%');
  // THE LINE — the corner the sim is braking for, as a readable strip.
  pill(ctx, 16, 440, 300, 28, '#0a0a14', 0.85);
  ctx.fillStyle = '#7dff6a';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('THE LINE — ' + theLine(state), 24, 455);
}

function theLine(state) {
  const p = state.player;
  if (state.rain) return 'RAIN SECTOR: LIFT, NO DRIFT';
  // Staged dry shots (cover/duel): the frame is a dry photo, so the
  // strip calls the dry sector. Kept short — the pill is 300 px, and
  // the longer "FLAT OUT, KEEP IT CLEAN" would run past its edge.
  // Pit/finish and live play never take this branch (other shot names).
  if (state.shot === 'cover' || state.shot === 'duel') return 'DRY SECTOR: FLAT OUT';
  if (p.heat > 88) return 'HEAT 90%: LIFT OR SPIN';
  if (p.wear > 0.6) return 'TYRES DYING: PIT NOW';
  if (p.lap >= 3) return 'LAST LAP: NITRO THE STRAIGHT';
  return 'T5: BRAKE LATE, DRIFT THE HAIRPIN';
}

export function drawWeatherChip(ctx, state) {
  const p = state.player;
  const wet = state.rain;
  const grip = Math.round((wet ? CONFIG.rainGrip : 1) * (1 - p.wear * 0.45) * 100);
  pill(ctx, 16, 186, 300, 30, '#0a0a14', 0.85);
  ctx.fillStyle = wet ? '#2fb7ff' : '#ffd166';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(wet ? '🌧 RAIN — GRIP ' + grip + '%' : '☀ DRY — GRIP ' + grip + '%', 24, 202);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'right';
  ctx.fillText('DRAFT +520', 308, 202);
  ctx.textAlign = 'left';
}

export function drawSpeedo(ctx, state) {
  const p = state.player;
  pill(ctx, 1080, 385, 184, 67, '#0a0a14', 0.88);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(kmh(p.speed)), 1096, 414);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('km/h', 1168, 428);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'right';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('BEST ' + formatLap(p.bestLapMs), 1252, 404);
  // Status on its own line under km/h — sharing the line ran the two
  // texts into each other ("km/hDRIFTING +").
  ctx.fillText(p.drifting ? 'DRIFTING +' : p.nitro < 100 && p.nitro > 0 ? 'NITRO ' + Math.round(p.nitro) : '', 1252, 444);
  ctx.textAlign = 'left';
}

export function drawMinimap(ctx, state) {
  const W = 1280;
  const x0 = W - 256;
  const y0 = 452;
  pill(ctx, x0, y0, 240, 20, '#0a0a14', 0.85);
  ctx.strokeStyle = '#666';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x0 + 120, y0 + 10, 108, 7, 0, 0, Math.PI * 2);
  ctx.stroke();
  for (const car of state.cars) {
    const t = ((car.s % 55000) + 55000) % 55000 / 55000;
    const a = t * Math.PI * 2 - Math.PI / 2;
    const cx = x0 + 120 + Math.cos(a) * 108;
    const cy = y0 + 10 + Math.sin(a) * 7;
    ctx.fillStyle = car.isPlayer ? '#ff2e2e' : car.color;
    ctx.beginPath();
    ctx.arc(cx, cy, car.isPlayer ? 4 : 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Cover title strip: the tagline, centred under the top bar, over the
// empty road — never over the cars.
export function drawTitleStrip(ctx, W) {
  const text = 'CHASE-CAM GT RACER  •  HEAT IS GRIP — GRIP IS SPEED';
  ctx.font = 'bold 15px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 44;
  const x = (W - w) / 2;
  pill(ctx, x, 54, w, 32, '#0a0a14', 0.85);
  ctx.fillStyle = '#ffd166';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, W / 2, 71);
  ctx.textAlign = 'left';
}

export function drawHud(ctx, state, W, opts) {
  const o = opts || {};
  drawTopBar(ctx, state, W);
  drawRivalPanels(ctx, state);
  // The pit panel covers the weather chip's right end, and the finish
  // panel covers the speedo — hide those two on the shots that own
  // the panel. Everything else stays.
  if (!o.hideWeatherChip) drawWeatherChip(ctx, state);
  drawBars(ctx, state);
  if (!o.hideSpeedo) drawSpeedo(ctx, state);
  drawMinimap(ctx, state);
  drawShotNote(ctx, state, W);
}

// Pit panel: centred, over the pit photo. The numbers are the race's
// own arithmetic — fresh tyres now vs eight seconds gone.
export function drawPitPanel(ctx, state) {
  const p = state.player;
  const t = pitTradeoff(p);
  const x = 280;
  const y = 96;
  const w = 720;
  const h = 250;
  pill(ctx, x, y, w, h, '#0a0a14', 0.92);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('PIT STOP — LAP ' + Math.min(3, p.lap) + '/3', x + 24, y + 30);
  ctx.fillStyle = '#fff';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('WEAR ' + Math.round(p.wear * 100) + '%  •  HEAT ' + Math.round(p.heat) + '%  •  GRIP NOW ' + t.gripNow + '%', x + 24, y + 62);
  const cols = [
    { title: 'KEEP GOING', grip: t.keepGoing.gripAfter, note: 'SPIN RISK ' + t.keepGoing.spinRisk + '%', col: '#ff8a3d' },
    { title: 'SOFT — 8 s', grip: t.pitSoft.gripAfter, note: 'GRIP 98% • FAST, WEARS OUT', col: '#7dff6a' },
    { title: 'HARD — 8 s', grip: t.pitHard.gripAfter, note: 'GRIP 89% • LASTS THE RACE', col: '#2fb7ff' },
  ];
  cols.forEach((c, i) => {
    const cx = x + 24 + i * 232;
    pill(ctx, cx, y + 88, 208, 128, '#1b1040', 0.9);
    ctx.fillStyle = c.col;
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(c.title, cx + 14, y + 116);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('GRIP ' + c.grip + '%', cx + 14, y + 152);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = '#ccc';
    ctx.fillText(c.note, cx + 14, y + 184);
  });
  ctx.fillStyle = '#ffd166';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('PRESS 1 KEEP  •  2 SOFT  •  3 HARD', x + 24, y + 228);
}

// Finish panel: on the RIGHT, over the empty track — the #91 stays
// fully visible on the left. Standings by points, descending, YOU on top.
export function drawFinishPanel(ctx, state) {
  const p = state.player;
  const order = [...state.cars].sort((a, b) => b.score - a.score);
  const x = 724;
  const y = 92;
  const w = 540;
  const h = 330;
  pill(ctx, x, y, w, h, '#0a0a14', 0.92);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('🏁 YOU WIN — SLIPSTREAM 91 CHAMPION', x + 22, y + 32);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('FINAL SCORE ' + Math.round(p.score), x + 22, y + 66);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#ccc';
  ctx.fillText('BEST LAP ' + formatLap(p.bestLapMs) + '  •  3 LAPS  •  ' + p.overtakes + ' OVERTAKES', x + 22, y + 92);
  order.forEach((car, i) => {
    const ry = y + 116 + i * 22;
    ctx.fillStyle = car.isPlayer ? '#ffd166' : '#fff';
    ctx.font = (car.isPlayer ? 'bold ' : '') + '14px system-ui, sans-serif';
    ctx.fillText(String(i + 1) + '  ' + car.name, x + 22, ry);
    ctx.textAlign = 'right';
    ctx.fillText(String(Math.round(car.score)), x + w - 22, ry);
    ctx.textAlign = 'left';
  });
}

// Title screen: the duel photo (cars sit low, sky is clear up top),
// big title, one-line pitch, controls strip along the bottom.
export function drawTitleScreen(ctx, photos, W, H) {
  drawPhoto(ctx, photos['bg-duel'], W, H);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 12;
  ctx.fillText('SLIPSTREAM 91', W / 2, 100);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('CHASE-CAM GT RACER  •  HEAT IS GRIP — GRIP IS SPEED', W / 2, 148);
  pill(ctx, 240, 440, 800, 30, '#0a0a14', 0.85);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('ARROWS STEER  •  SPACE DRIFT  •  SHIFT NITRO  •  P PIT  •  R RESTART  •  ENTER RACE', W / 2, 456);
  ctx.textAlign = 'left';
}

// One frame of the race: photo first, HUD on top, panels last.
export function drawRaceFrame(ctx, photos, state, shot, W, H) {
  const photoName = shot === 'pit' ? 'bg-pit' : shot === 'finish' ? 'bg-finish' : shot === 'duel' ? 'bg-duel' : 'bg-cover';
  drawPhoto(ctx, photos[photoName], W, H);
  drawHud(ctx, state, W, { hideSpeedo: shot === 'finish', hideWeatherChip: shot === 'pit' });
  if (shot === 'cover') drawTitleStrip(ctx, W);
  if (shot === 'pit') drawPitPanel(ctx, state);
  if (shot === 'finish') drawFinishPanel(ctx, state);
  // Sponsor strip along the very bottom edge of the frame.
  ctx.fillStyle = 'rgba(10,10,20,0.6)';
  ctx.fillRect(0, H - 8, W, 8);
}

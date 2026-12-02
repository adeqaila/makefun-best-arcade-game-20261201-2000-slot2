// Chase-view road renderer: a pseudo-3D road drawn entirely with
// 2D canvas paths — no WebGL, no external assets. Sunset sky, mountain
// ridges, a stone wall, sponsor banners, pine trees, rain spray.
// The road is projected segment by segment from the player's seat,
// so every curve, hill and wet sector the sim knows shows on screen.
import { CONFIG, SPONSORS, TRACK_NAME } from '../config.js';
import { TRACK, TRACK_LENGTH, segmentAt } from '../race/track-curves.js';

const SEG = CONFIG.segmentLength;
const ROAD = CONFIG.roadHalfWidth;

// Project a world point to the screen.
function project(x, y, z, camX, camY, camZ, depth, W, H) {
  const dz = z - camZ;
  if (dz <= 1) return null;
  const scale = depth / dz;
  return {
    x: W / 2 + scale * (x - camX) * (W / 2),
    y: H / 2 - scale * (y - camY) * (H / 2),
    w: scale * ROAD * (W / 2),
    scale,
  };
}

// Deterministic per-segment decoration: 0..1 from the segment index.
function segRand(i, salt) {
  let a = (i * 2654435761 + salt * 40503) >>> 0;
  a = (a ^ (a >>> 13)) >>> 0;
  a = (a * 1274126177) >>> 0;
  return ((a ^ (a >>> 16)) >>> 0) / 4294967296;
}

function drawSky(ctx, W, H, frame, playerS) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  g.addColorStop(0, '#1b1040');
  g.addColorStop(0.45, '#5b2368');
  g.addColorStop(0.75, '#c65a3c');
  g.addColorStop(1, '#ffb347');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H * 0.62);
  // Sun, low and big, with a halo.
  const sunX = W * 0.78;
  const sunY = H * 0.30;
  const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 120);
  halo.addColorStop(0, 'rgba(255,214,120,0.9)');
  halo.addColorStop(0.4, 'rgba(255,150,60,0.35)');
  halo.addColorStop(1, 'rgba(255,150,60,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 130, sunY - 130, 260, 260);
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 30, 0, Math.PI * 2);
  ctx.fill();
  // Clouds drift slowly with the race.
  ctx.fillStyle = 'rgba(255,200,160,0.55)';
  for (let i = 0; i < 5; i += 1) {
    const cx = ((i * 311 + playerS * 0.02 + frame * 0.05) % (W + 260)) - 130;
    const cy = 34 + i * 22;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 74, 13, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 44, cy + 6, 52, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Two mountain ridges, parallaxed by distance driven.
  drawRidge(ctx, W, H, playerS * 0.012, 0.44, '#4a2a63', 46);
  drawRidge(ctx, W, H, playerS * 0.03, 0.52, '#33204d', 30);
}

function drawRidge(ctx, W, H, off, baseY, color, amp) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, H * baseY + 40);
  const step = 64;
  for (let x = -step; x <= W + step; x += step) {
    const k = Math.floor((x + off) / step);
    const h = amp * (0.4 + 0.6 * Math.abs(Math.sin(k * 12.9898) * 43758.5453 % 1));
    ctx.lineTo(x, H * baseY - h);
  }
  ctx.lineTo(W, H * baseY + 40);
  ctx.closePath();
  ctx.fill();
}

function drawTree(ctx, x, y, s) {
  // Pine: trunk + three layered canopies.
  ctx.fillStyle = '#3a2415';
  ctx.fillRect(x - 2 * s, y - 14 * s, 4 * s, 14 * s);
  const greens = ['#1d5c2e', '#26803c', '#2f9e4b'];
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = greens[i];
    const w = (26 - i * 6) * s;
    const top = y - (14 + i * 16) * s;
    ctx.beginPath();
    ctx.moveTo(x, top - 12 * s);
    ctx.lineTo(x - w / 2, top + 8 * s);
    ctx.lineTo(x + w / 2, top + 8 * s);
    ctx.closePath();
    ctx.fill();
  }
}

function drawBanner(ctx, x, y, s, text) {
  const w = 92 * s;
  const h = 22 * s;
  ctx.fillStyle = '#123a8f';
  ctx.fillRect(x - w / 2, y - h, w, h);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.max(6, 13 * s)}px monospace`;
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y - h + 15 * s);
  ctx.strokeStyle = '#0a2350';
  ctx.lineWidth = Math.max(1, 2 * s);
  ctx.strokeRect(x - w / 2, y - h, w, h);
}

// The road itself. Walks forward from the player's segment, projecting
// each one; far segments are drawn first so near ones overlap them.
export function drawRoad(ctx, state, W, H) {
  const player = state.player;
  // Floored modulo: the player starts at s = -1600 (behind the line),
  // and JS % keeps the sign — a raw % would index segments[-8].
  const baseIndex = ((Math.floor(player.s / SEG) % TRACK.count) + TRACK.count) % TRACK.count;
  const baseSeg = TRACK.segments[baseIndex];
  const basePercent = (((player.s % SEG) + SEG) % SEG) / SEG;
  const playerX = player.lat * ROAD;
  const camY = CONFIG.cameraHeight + baseSeg.y;
  const camZ = player.s - basePercent * SEG;
  const depth = CONFIG.cameraDepth;
  const drawN = CONFIG.drawDistance;

  // Accumulate the road's lateral drift from its curves.
  let x = 0;
  let dx = -(baseSeg.curve * baseSeg.ease);
  const projected = [];
  for (let n = 0; n < drawN; n += 1) {
    const seg = TRACK.segments[(baseIndex + n) % TRACK.count];
    // Distance ahead of the camera, in world units — relative, never
    // absolute: the player is on lap 2-3, so an absolute track
    // position would sit a whole lap behind the camera and project
    // to nothing.
    const z1 = camZ + (n - basePercent) * SEG;
    const z2 = z1 + SEG;
    const p1 = project(x, seg.y, z1, playerX, camY, camZ, depth, W, H);
    const p2 = project(x + dx, seg.y, z2, playerX, camY, camZ, depth, W, H);
    const xStart = x;
    const xEnd = x + dx;
    x += dx;
    dx += seg.curve * seg.ease;
    if (!p1 || !p2) continue;
    if (p2.y >= p1.y) continue; // far point must sit above the near one
    projected.push({ seg, p1, p2, n, xStart, xEnd });
  }
  // Far to near.
  for (let i = projected.length - 1; i >= 0; i -= 1) {
    const { seg, p1, p2 } = projected[i];
    const alt = seg.index % 2 === 0;
    const wet = seg.wet;
    // Grass shoulders, full width.
    ctx.fillStyle = wet ? (alt ? '#2c4a22' : '#2a4520') : (alt ? '#3f6b2f' : '#3a632c');
    ctx.fillRect(0, p2.y, W, p1.y - p2.y);
    // Rumble strips.
    drawStrip(ctx, p1, p2, -1, alt ? '#d23b3b' : '#f2f2f2');
    drawStrip(ctx, p1, p2, 1, alt ? '#d23b3b' : '#f2f2f2');
    // Asphalt.
    ctx.fillStyle = wet ? (alt ? '#33363e' : '#2e3138') : (alt ? '#3d4048' : '#383b43');
    ctx.beginPath();
    ctx.moveTo(p1.x - p1.w, p1.y);
    ctx.lineTo(p1.x + p1.w, p1.y);
    ctx.lineTo(p2.x + p2.w, p2.y);
    ctx.lineTo(p2.x - p2.w, p2.y);
    ctx.closePath();
    ctx.fill();
    // Centre dashes.
    if (alt) {
      ctx.fillStyle = wet ? '#c9a227' : '#e8d44d';
      ctx.beginPath();
      ctx.moveTo(p1.x - p1.w * 0.02, p1.y);
      ctx.lineTo(p1.x + p1.w * 0.02, p1.y);
      ctx.lineTo(p2.x + p2.w * 0.02, p2.y);
      ctx.lineTo(p2.x - p2.w * 0.02, p2.y);
      ctx.closePath();
      ctx.fill();
    }
    // Wet sheen.
    if (wet) {
      ctx.fillStyle = 'rgba(140,180,255,0.10)';
      ctx.beginPath();
      ctx.moveTo(p1.x - p1.w, p1.y);
      ctx.lineTo(p1.x + p1.w, p1.y);
      ctx.lineTo(p2.x + p2.w, p2.y);
      ctx.lineTo(p2.x - p2.w, p2.y);
      ctx.closePath();
      ctx.fill();
    }
    // Scenery: stone wall on the left where the section says so.
    if (seg.wall && p2.w > 4) drawWall(ctx, p1, p2);
    // Trees and sponsor banners, deterministic per segment.
    drawScenery(ctx, seg, p1, p2, W);
  }
  return { camX: playerX, camY, camZ, depth, projected };
}

function drawStrip(ctx, p1, p2, side, color) {
  const w1 = p1.w * 0.09;
  const w2 = p2.w * 0.09;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(p1.x + side * p1.w, p1.y);
  ctx.lineTo(p1.x + side * (p1.w + w1), p1.y);
  ctx.lineTo(p2.x + side * (p2.w + w2), p2.y);
  ctx.lineTo(p2.x + side * p2.w, p2.y);
  ctx.closePath();
  ctx.fill();
}

function drawWall(ctx, p1, p2) {
  // Stone wall hugging the left edge, with brick courses.
  const h1 = p1.w * 0.16;
  const h2 = p2.w * 0.16;
  ctx.fillStyle = '#8d8578';
  ctx.beginPath();
  ctx.moveTo(p1.x - p1.w * 1.09, p1.y);
  ctx.lineTo(p1.x - p1.w * 1.09, p1.y - h1);
  ctx.lineTo(p2.x - p2.w * 1.09, p2.y - h2);
  ctx.lineTo(p2.x - p2.w * 1.09, p2.y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#6f675c';
  ctx.beginPath();
  ctx.moveTo(p1.x - p1.w * 1.09, p1.y - h1);
  ctx.lineTo(p2.x - p2.w * 1.09, p2.y - h2);
  ctx.lineTo(p2.x - p2.w * 1.09, p2.y - h2 * 0.7);
  ctx.lineTo(p1.x - p1.w * 1.09, p1.y - h1 * 0.7);
  ctx.closePath();
  ctx.fill();
}

function drawScenery(ctx, seg, p1, p2, W) {
  const r = segRand(seg.index, 7);
  const midY = (p1.y + p2.y) / 2;
  const midW = (p1.w + p2.w) / 2;
  // Trees on both verges, denser where the section says so.
  if (seg.trees && midW > 6) {
    if (r < 0.55) {
      const tx = p1.x - p1.w * (1.6 + r * 1.2);
      drawTree(ctx, tx, p1.y, Math.max(0.15, p1.w / 320));
    }
    if (segRand(seg.index, 11) < 0.5) {
      const tx = p1.x + p1.w * (1.7 + segRand(seg.index, 13) * 1.2);
      drawTree(ctx, tx, p1.y, Math.max(0.15, p1.w / 320));
    }
  }
  // Sponsor banner across the road every ~14 segments — only when
  // close enough to read, and never so close the scale explodes: a
  // banner on the segment right under the camera would render at a
  // ~200 px font and fill the bottom of the frame with one giant
  // word (caught in the title draft: "NITRO+" at 219 px).
  if (seg.index % 14 === 5 && p1.w > 500 && p1.w < 1600) {
    const s = Math.max(0.12, p1.w / 700);
    const text = SPONSORS[Math.floor(segRand(seg.index, 3) * SPONSORS.length)];
    drawBanner(ctx, p1.x, p1.y - p1.w * 0.34, s, text);
  }
  void midY;
  void midW;
  void W;
}

// Rain: diagonal streaks plus spray kicked up at the bottom of the
// frame. Only drawn when the player is in a wet sector.
export function drawRain(ctx, W, H, frame, on) {
  if (!on) return;
  ctx.strokeStyle = 'rgba(200,220,255,0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 90; i += 1) {
    const x = ((i * 137 + frame * 22) % (W + 80)) - 40;
    const y = ((i * 211 + frame * 34) % H);
    ctx.moveTo(x, y);
    ctx.lineTo(x - 7, y + 16);
  }
  ctx.stroke();
  // Spray mist along the road surface.
  ctx.fillStyle = 'rgba(210,225,255,0.16)';
  for (let i = 0; i < 14; i += 1) {
    const x = ((i * 173 + frame * 9) % W);
    const y = H - 30 - ((i * 53) % 60);
    ctx.beginPath();
    ctx.ellipse(x, y, 42, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Screen position of a car at distance s with lateral offset lat,
// from the road projection drawRoad just built. Returns null when the
// car is behind the camera or beyond the drawn road.
export function carScreenPos(projected, s, lat, baseS) {
  // Raw distance ahead — never wrapped: a car a lap down sits
  // BEHIND the camera, not 44 km up the road. Only cars genuinely
  // ahead (and close enough to read) get a screen position.
  const rel = s - baseS;
  if (rel < 0 || rel > 12000) return null;
  const n = Math.floor(rel / SEG);
  let entry = projected.find((e) => e.n === n);
  if (!entry) {
    const sorted = [...projected].sort((a, b) => a.n - b.n);
    entry = sorted.find((e) => e.n >= n) ?? null;
    if (!entry) return null;
  }
  const t = (rel % SEG) / SEG;
  const x = entry.p1.x + (entry.p2.x - entry.p1.x) * t + lat * (entry.p1.w + (entry.p2.w - entry.p1.w) * t);
  const y = entry.p1.y + (entry.p2.y - entry.p1.y) * t;
  const w = entry.p1.w + (entry.p2.w - entry.p1.w) * t;
  const scale = entry.p1.scale + (entry.p2.scale - entry.p1.scale) * t;
  return { x, y, w, scale, dist: rel };
}

export { drawSky, TRACK_NAME };

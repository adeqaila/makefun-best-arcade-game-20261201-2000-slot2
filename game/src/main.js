// SLIPSTREAM 91 — main: boot, fixed-step loop, render dispatch, shot mode.
// Live play: arrows/WASD + Space drift + Shift nitro + P pit + R restart.
// Hold A for autopilot demo.
// ?shot=<cover|duel|pit|finish>&seed=1 stages one frozen frame from the real
// sim and sets window.__shotReady — the capture tool waits for that flag.
// ?shot=title stages a standalone title-screen DRAFT (work/title-draft.jpg
// only — never a submission screenshot).
import { CONFIG } from './config.js';
import { createRaceState, autopilotInput, stepRace } from './race/race-state.js';
import { makeInput, pollInput, wasPressed, endFrameInput } from './feel/input.js';
import { cameraFor } from './feel/camera-that-shows-the-rival.js';
import { drawSky, drawRoad, drawRain, carScreenPos } from './render/render-road-chase-view.js';
import { drawRearCar, drawNameTag, drawHud, drawPitPanel, drawFinishPanel, drawTitleCard, drawTitleScreen } from './render/render-cars-and-hud.js';
import { nearestRivalAhead, nearestRivalBehind } from './race/rival-brains-each-with-a-weakness.js';
import { applyPitStop } from './race/pit-tradeoff-grip-vs-time.js';
import { stageShot } from './shots/director.js';
import { TRACK_LENGTH } from './race/track-curves.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Number.parseInt(params.get('seed') || '1', 10) || 1;

let state = createRaceState(seed);
const input = makeInput();
let auto = false;

function render(st) {
  const cw = canvas.width;
  const ch = canvas.height;
  drawSky(ctx, cw, ch, st.frame, st.player.s);
  const road = drawRoad(ctx, st, cw, ch);
  // Rivals, farthest first so near ones overlap them. Name tags are
  // drawn AFTER the HUD so a close rival's tag never hides under a
  // HUD strip. Tags closer than 20 px vertically are dropped — at
  // race start the whole pack sits near the horizon and eight tags
  // would print on top of each other.
  const tags = [];
  const tagYs = [];
  const rivals = st.cars
    .filter((c) => !c.isPlayer)
    .map((c) => ({ car: c, pos: carScreenPos(road.projected, c.s, c.lat, st.player.s) }))
    .filter((e) => e.pos && e.pos.dist > 8 && e.pos.dist < TRACK_LENGTH * 0.55)
    .sort((a, b) => b.pos.dist - a.pos.dist);
  for (const { car, pos } of rivals) {
    const w = Math.max(14, Math.min(420, pos.w * 0.62));
    // Silhouette variety: DRAKE-11 runs the big-endplate wing, the
    // rest split between the GT wing and a low lip spoiler by name.
    const variant = car.name === 'DRAKE-11' ? 2 : (car.name.charCodeAt(0) * 7 + car.name.length) % 2;
    drawRearCar(ctx, pos.x, pos.y, w, car.color, car.dark, car.name.split('-')[1] || '7', false, variant);
    if (w > 30) {
      const ty = pos.y - w * 0.42 - 38;
      if (!tagYs.some((y) => Math.abs(y - ty) < 20)) {
        tagYs.push(ty);
        tags.push({ x: pos.x, y: ty, w, name: car.name, gap: pos.dist / 10, color: car.color });
      }
    }
  }
  // The player's #91, big at the bottom centre, always in frame.
  // The chase camera leans a little toward the rival ahead.
  // Staged framing: the cover nudges the hero car right so the rival
  // ahead-left reads fully; the duel shifts it further for a true
  // side-by-side. Live play keeps the centred chase cam.
  const cam = cameraFor(st.player, nearestRivalAhead(st.player, st.cars), nearestRivalBehind(st.player, st.cars), st.frame);
  const stageShift = st.shot === 'duel' ? 150 : st.shot === 'cover' ? 60 : 0;
  drawRearCar(ctx, cw / 2 + cam.lean * 120 + stageShift, ch - 8, 340, '#ff2e2e', '#8f0f0f', '91', true, 0, st.player.nos || 0);
  drawRain(ctx, cw, ch, st.frame, st.rain);
  if (st.mode === 'title') {
    // Title screen: no HUD, no name tags — logo + PRESS START only.
    drawTitleScreen(ctx, cw, ch);
  } else {
    drawHud(ctx, cw, ch, st);
    for (const t of tags) drawNameTag(ctx, t.x, t.y, t.w, t.name, t.gap, t.color);
    if (st.mode === 'pit') drawPitPanel(ctx, cw, ch, st);
    if (st.mode === 'finish') drawFinishPanel(ctx, cw, ch, st);
    if (st.showTitle) drawTitleCard(ctx, cw, 66, 140);
  }
  void CONFIG;
}

function frame(now) {
  const dt = 1 / 60;
  const polled = pollInput(input);
  if (wasPressed(input, 'r') || wasPressed(input, 'R')) {
    state = createRaceState(seed);
  }
  if (wasPressed(input, 'p') || wasPressed(input, 'P')) {
    state.mode = state.mode === 'pit' ? 'race' : 'pit';
  }
  if (state.mode === 'pit') {
    if (wasPressed(input, '1')) { applyPitStop(state.player, 'soft'); state.mode = 'race'; }
    if (wasPressed(input, '2')) { applyPitStop(state.player, 'hard'); state.mode = 'race'; }
    if (wasPressed(input, '3')) { state.mode = 'race'; }
  } else if (!state.raceOver) {
    state.timeMs += dt * 1000;
    state.frame += 1;
    stepRace(state, auto ? autopilotInput(state) : polled, dt);
  }
  render(state);
  endFrameInput(input);
  requestAnimationFrame(frame);
  void now;
}

if (shotName) {
  // Staged shot: run the real sim forward, render one frozen frame.
  state = stageShot(shotName, seed);
  render(state);
  window.__shotReady = true;
} else {
  // Live play. Hold A for autopilot demo.
  window.addEventListener('keydown', (e) => { if (e.key === 'a' || e.key === 'A') auto = true; });
  window.addEventListener('keyup', (e) => { if (e.key === 'a' || e.key === 'A') auto = false; });
  requestAnimationFrame(frame);
}

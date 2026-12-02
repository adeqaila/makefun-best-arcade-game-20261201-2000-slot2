// SLIPSTREAM 91 — live game. Photo world, code HUD.
// Title → race → pit (P, then 1/2/3) → finish. R restarts instantly.
// ?shot=cover|duel|pit|finish stages one frozen frame for screenshots.
import { CONFIG } from './config.js';
import { createRaceState, stepRace, autopilotInput, raceOrder } from './race/race-state.js';
import { makeInput, pollInput, wasPressed, endFrameInput } from './feel/input.js';
import { loadPhotos, drawRaceFrame, drawTitleScreen } from './render/render-photo-scene.js';
import { stageShot } from './shots/director.js';
import { applyPitStop } from './race/pit-tradeoff-grip-vs-time.js';

const W = 1280;
const H = 480;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotParam = params.get('shot');
const seed = Number(params.get('seed') || 1);

let photos = {};
let state = createRaceState(seed);
let mode = 'title'; // title | race | pit | finish
let last = performance.now();

function startRace() {
  state = createRaceState(seed);
  mode = 'race';
}

function openPit() {
  if (mode !== 'race' || state.raceOver) return;
  mode = 'pit';
  state.mode = 'pit';
}

function closePit(choice) {
  if (mode !== 'pit') return;
  if (choice === 'soft' || choice === 'hard') applyPitStop(state.player, choice);
  state.mode = 'race';
  mode = 'race';
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const input = makeInputState();
  if (mode === 'title') {
    if (wasPressed(input, 'Enter') || wasPressed(input, ' ')) startRace();
  } else if (mode === 'race') {
    const sim = pollInput(input);
    stepRace(state, sim, dt);
    state.timeMs += dt * 1000;
    state.frame += 1;
    if (wasPressed(input, 'p') || wasPressed(input, 'P')) openPit();
    if (state.raceOver) { mode = 'finish'; state.mode = 'finish'; }
  } else if (mode === 'pit') {
    if (wasPressed(input, '1')) closePit('keep');
    else if (wasPressed(input, '2')) closePit('soft');
    else if (wasPressed(input, '3')) closePit('hard');
  }
  if (wasPressed(input, 'r') || wasPressed(input, 'R')) startRace();
  endFrameInput(input);
  draw();
  requestAnimationFrame(frame);
}

let inputState = null;
function makeInputState() {
  if (!inputState) inputState = makeInput();
  return inputState;
}

function draw() {
  if (mode === 'title') {
    drawTitleScreen(ctx, photos, W, H);
    return;
  }
  const shot = mode === 'pit' ? 'pit' : mode === 'finish' ? 'finish' : 'race';
  if (mode === 'pit' && !state.shotNote) state.shotNote = 'PIT NOW? FRESH TIRES +GRIP, −8 s vs KEEP GOING';
  drawRaceFrame(ctx, photos, state, shot, W, H);
}

loadPhotos().then((loaded) => {
  photos = loaded;
  if (shotParam) {
    // Frozen staged frame for screenshots: no loop, one draw.
    state = stageShot(shotParam, seed);
    state.showTitle = shotParam === 'cover';
    drawRaceFrame(ctx, photos, state, shotParam, W, H);
    document.title = 'SLIPSTREAM 91 — shot ' + shotParam;
    return;
  }
  requestAnimationFrame(frame);
});

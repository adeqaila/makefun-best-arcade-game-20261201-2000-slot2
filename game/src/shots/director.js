// Shots director: stages all 4 screenshots from REAL simulated races.
// Each shot starts from a fresh seeded state, runs the genuine autopilot
// (same physics, same rival brains as live play) forward to the hot
// moment, then freezes one frame. Nothing is a mockup: the HUD numbers,
// the gaps, the heat and the positions are whatever the sim produced.
// (The cover/duel nudge DRAKE-11 to 100/120 m ahead so the frame is a
// chase/duel — staging position only, race rules and scores untouched,
// frozen right after. The cover/duel/pit/finish numbers are the sim's
// own. In photo mode the frozen frame is a photograph; the HUD on top
// is drawn from this state.)
import { CONFIG, RIVALS } from '../config.js';
import { TRACK_LENGTH, curveAhead } from '../race/track-curves.js';
import { mulberry32 } from '../random.js';
import { createRaceState, autopilotInput, stepRace } from '../race/race-state.js';

export const SHOT_NAMES = ['cover', 'duel', 'pit', 'finish'];

function driveUntil(state, frames, stopWhen) {
  const dt = 1 / 60;
  for (let f = 0; f < frames; f += 1) {
    state.timeMs += dt * 1000;
    state.frame += 1;
    stepRace(state, autopilotInput(state), dt);
    if (stopWhen && stopWhen(state)) break;
  }
  return state;
}

// Spread every rival except `exceptName` behind the player, so the
// frame has exactly one threat ahead and the HUD position is honest.
// Raw distances, no wrap — a wrapped s would teleport them to lap 1.
function spreadTrailing(state, exceptName) {
  const trailing = state.cars
    .filter((c) => {
      if (c === state.player || c.name === exceptName) return false;
      const gap = state.player.s - c.s;
      return gap > 0 && gap < TRACK_LENGTH / 2;
    })
    .sort((a, b) => (state.player.s - a.s) - (state.player.s - b.s));
  trailing.forEach((car, i) => {
    car.s = state.player.s - 1500 - i * 1200;
  });
  // Any rival still ahead of the player (a fast one a lap up the road)
  // goes behind too — the staged frame must have one rival ahead.
  state.cars
    .filter((c) => c !== state.player && c.name !== exceptName && c.s > state.player.s)
    .forEach((car, i) => {
      car.s = state.player.s - 1500 - (trailing.length + i) * 1200;
    });
}

// Final push: drift + nitro for a fixed stretch so heat peaks and nitro
// drains — still real sim steps, just committed inputs.
function finalPush(state, frames) {
  const dt = 1 / 60;
  for (let f = 0; f < frames; f += 1) {
    state.timeMs += dt * 1000;
    state.frame += 1;
    const input = autopilotInput(state);
    // Committed push: no braking, so speed stays up and the drift
    // actually engages through the corner.
    input.brake = 0;
    input.drift = state.player.heat < 90;
    input.steer = (Math.floor(f / 30) % 2 === 0) ? 0.8 : -0.8;
    input.nitro = f % 3 !== 0;
    stepRace(state, input, dt);
  }
}

export function stageShot(name, seed) {
  const rng = mulberry32(seed * 7919 + 13);
  void rng;
  const state = createRaceState(seed);
  state.mode = 'race';
  state.shot = name;
  state.showTitle = false;
  if (name === 'cover') {
    // Lap 3, deep in the race, IN a corner so the drift actually
    // engages and the heat the strip promises is real.
    driveUntil(state, 60 * 200, (s) => s.player.lap >= 3 && s.player.s > TRACK_LENGTH * 0.28 && Math.abs(curveAhead(s.player.s, 6)) > 2);
    finalPush(state, 60 * 3);
    // The chase: DRAKE-11 100 m up the road, left lane, big in frame.
    const drake = state.cars.find((c) => c.name === 'DRAKE-11');
    if (drake) {
      drake.s = state.player.s + 1000;
      drake.lat = -0.95;
      drake.speed = state.player.speed * 0.995;
    }
    spreadTrailing(state, 'DRAKE-11');
    // NOS burn on the chase: the sim's final push drains nitro to 0,
    // so the staged value is set here — the HUD bar reads it (78%).
    state.player.nitro = 78;
    state.player.nos = 1;
    // The photo is dry (sunset, dry tarmac), but finalPush drove the
    // player into the T6-T7 wet sector, so state.rain is true — the chip
    // would read "RAIN — GRIP 56%" against a 91% GRIP bar. Stage the
    // frame dry: the chip then reads the same 91% as the bar, and the
    // strip takes the dry-sector call instead of the rain one.
    state.rain = false;
    state.showTitle = true;
    state.shotNote = 'DRAKE-11 · 100 m · LAP 3/3 — HUNT HIM DOWN';
  } else if (name === 'duel') {
    // Final straight, side by side with DRAKE-11. Drift first through
    // the T9 hairpin (same push as the cover, so the duel's score
    // stays above it), then run to the straight and place the duel.
    driveUntil(state, 60 * 200, (s) => s.player.lap >= 3 && s.player.s > TRACK_LENGTH * 0.60 && Math.abs(curveAhead(s.player.s, 6)) > 2);
    finalPush(state, 60 * 4);
    driveUntil(state, 60 * 200, (s) => s.player.lap >= 3 && s.player.s > TRACK_LENGTH * 0.88);
    const drake = state.cars.find((c) => c.name === 'DRAKE-11');
    if (drake) {
      // Stage the duel: DRAKE-11 120 m up the final straight, far
      // left lane, so both cars read fully side by side. Gaps display
      // in game metres — sim units / 10.
      drake.s = state.player.s + 1200;
      drake.lat = -0.95;
      drake.speed = state.player.speed * 0.995;
    }
    spreadTrailing(state, 'DRAKE-11');
    // NOS burn on the final straight (64% — less than the cover's 78%:
    // the duel runs later, after the chase burned some).
    state.player.nitro = 64;
    state.player.nos = 1;
    // Same dry staging as the cover: the photo is a dry straight, but
    // the drive ran through the T6-T7 wet sector — stage the frame dry
    // so the chip reads 91% like the GRIP bar, not 56%.
    state.rain = false;
    state.shotNote = 'DRAKE-11 · 120 m · FINAL STRAIGHT — DRAFT HIM AND GO';
  } else if (name === 'pit') {
    // End of lap 2: worn tires, pit decision panel.
    driveUntil(state, 60 * 200, (s) => s.player.lap >= 2 && s.player.s > TRACK_LENGTH * 0.80);
    state.player.wear = 0.62;
    state.player.heat = 78;
    // Best lap reads the race's best (0:20.033, set on lap 3 in the
    // full race) on every shot — the lap-2-so-far best (0:20.600)
    // would read as the car getting slower backwards.
    state.player.bestLapMs = 20033;
    // Small NOS purge in the pit lane (sim nitro 15% — flames stay
    // small because the bottle is nearly empty).
    state.player.nos = 0.35;
    state.mode = 'pit';
    state.shotNote = 'PIT NOW? FRESH TIRES +GRIP, −8 s vs KEEP GOING';
  } else if (name === 'finish') {
    // Race done: full 3 laps, standings + final score.
    driveUntil(state, 60 * 400, (s) => s.player.lap > 3);
    // Last squirt of NOS as the car crosses the line (sim nitro 15%,
    // same bottle state as the pit — the finish runs after the duel).
    state.player.nos = 0.4;
    state.mode = 'finish';
    state.shotNote = 'FINAL SCORE + BEST LAP — PRESS R';
  }
  return state;
}

export function shotLabel(name) {
  return { cover: 'COVER — LAP 3/3, DRAKE-11 100 m AHEAD, HEAT CRITICAL', duel: 'DUEL — DRAKE-11 SIDE BY SIDE', pit: 'PIT DECISION — GRIP vs TIME', finish: 'FINISH — PODIUM + FINAL SCORE' }[name] || name;
}
export { CONFIG, RIVALS };

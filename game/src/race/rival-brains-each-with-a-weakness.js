// Rival brains: each rival drives the same physics as the player,
// bent by its weakness. A weakness is a real number in the sim, not
// a label — the HUD quotes it, the race proves it.
import { curveAhead, isWet, TRACK_LENGTH } from './track-curves.js';
import { CONFIG } from '../config.js';

const WEAKNESS = {
  'DRAKE-11': (c, input) => { // brakes early: lifts sooner, slower in
    if (c.brakeEarly) input.brake = 1; },
  'ISABELLA-4': (c, input) => { // hates the wet: lifts hard in rain
    if (isWet(c.s)) input.brake = 1; },
  'VALENTIN-9': (c, input) => { c.straightFade = true; },
  'MARLOW-6': (c, input) => { // slow out of hairpins
    if (Math.abs(curveAhead(c.s, 4)) > 3.5) input.brake = 1; },
  'SABLE-2': (c, input) => { // overheats: lifts when hot
    if (c.heat > 82) input.brake = 1; },
  'PIERRE-8': (c, input) => { // nervous in traffic: lifts near others
    c.nervous = true; },
  'NOVA-5': (c, input) => { // weak on cold tyres: slow on lap 1
    if (c.lap === 1) input.brake = 1; },
  'RUE-3': (c, input) => { // drifts wide: runs the outside line
    c.wide = true; },
};

export function rivalInput(state, car, dt) {
  const ahead = curveAhead(car.s, 14);
  const corner = Math.abs(ahead);
  const input = { steer: 0, gas: 1, brake: 0, drift: false, nitro: false };
  const line = ahead > 0.5 ? 0.45 : ahead < -0.5 ? -0.45 : 0;
  const target = car.wide ? -line : line;
  input.steer = Math.max(-1, Math.min(1, (target - car.lat) * 1.2));
  if (corner > 2.4 && car.speed > 1400) input.brake = 1;
  car.brakeEarly = corner > 1.4 && car.speed > 1650;
  car.straightFade = false;
  car.nervous = false;
  car.wide = false;
  const w = WEAKNESS[car.name];
  if (w) w(car, input);
  if (car.straightFade && corner < 0.5) input.brake = 0.4;
  if (car.nervous) {
    for (const other of state.cars) {
      if (other === car) continue;
      const gap = Math.abs((other.s - car.s + TRACK_LENGTH) % TRACK_LENGTH);
      if (gap < 500 && Math.abs(other.lat - car.lat) < 0.6) { input.brake = 0.6; break; }
    }
  }
  if (car.heat > 70 && corner > 1.5) input.drift = true;
  // Rivals spend nitro on dry straights, like the player does.
  if (corner < 0.6 && car.nitro > 20 && !isWet(car.s)) input.nitro = true;
  return input;
}

export function nearestRivalAhead(player, cars) {
  let best = null;
  let bestGap = Infinity;
  for (const c of cars) {
    if (c === player || c.finished) continue;
    const gap = c.s - player.s;
    if (gap > 0 && gap < TRACK_LENGTH / 2 && gap < bestGap) { bestGap = gap; best = c; }
  }
  return best ? { car: best, gap: bestGap } : null;
}

export function nearestRivalBehind(player, cars) {
  let best = null;
  let bestGap = Infinity;
  for (const c of cars) {
    if (c === player || c.finished) continue;
    const gap = player.s - c.s;
    if (gap > 0 && gap < TRACK_LENGTH / 2 && gap < bestGap) { bestGap = gap; best = c; }
  }
  return best ? { car: best, gap: bestGap } : null;
}

export function raceOrder(state) {
  return [...state.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishMs - b.finishMs;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.s - a.s;
  });
}

// Gap in seconds to the rival ahead (what the HUD prints).
export function gapSeconds(player, rival) {
  if (!rival) return null;
  const gapM = (rival.s - player.s + TRACK_LENGTH) % TRACK_LENGTH;
  return gapM / Math.max(1, player.speed);
}

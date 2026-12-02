// Race state: 9 cars on a loop, 3 laps, one unifying number — HEAT.
// Drift and nitro build heat and score; heat past 90% costs grip;
// worn tyres cost grip; the wet costs grip. The pit buys it all back
// for 8 seconds. Everything the HUD shows comes from this state.
import { CONFIG, RIVALS } from '../config.js';
import { TRACK_LENGTH, curveAhead, isWet, segmentAt } from './track-curves.js';
import { mulberry32 } from '../random.js';
import { rivalInput } from './rival-brains-each-with-a-weakness.js';

export function makeCar(name, color, dark, skill, isPlayer, s, lat, weakness, counter) {
  return {
    name, color, dark, skill, isPlayer, weakness: weakness || '', counter: counter || '',
    s, lat, speed: 0, heat: 35, wear: 0, nitro: 100, nos: 0,
    score: 0, lap: 1, bestLapMs: 0, lapStartMs: 0,
    finished: false, finishMs: 0, overtakes: 0, draftTime: 0,
    drifting: false, offRoad: false, spinRisk: 0,
  };
}

export function createRaceState(seed) {
  const rng = mulberry32(seed * 7919 + 13);
  const cars = [];
  // Player starts P9 (last) — every overtake is earned on screen.
  const grid = [...RIVALS];
  grid.forEach((r, i) => {
    cars.push(makeCar(r.name, r.color, r.dark, r.skill, false, 600 - i * 260, (rng() - 0.5) * 1.1, r.weakness, r.counter));
  });
  const player = makeCar('YOU', '#ff2e2e', '#8f0f0f', 1, true, -1600, 0, '', '');
  cars.push(player);
  return {
    seed, cars, player,
    mode: 'race', // race | pit | finish
    timeMs: 0, frame: 0,
    raceOver: false,
    shotNote: '',
    rain: false,
    rng,
  };
}

function gripOf(car, wet) {
  let g = 1 - car.wear * 0.45;
  if (car.heat > CONFIG.overheatAt) g *= 0.82;
  if (wet) g *= CONFIG.rainGrip;
  return Math.max(0.35, g);
}

// One fixed step for one car. Input: { steer -1..1, gas 0..1, brake 0..1,
// drift bool, nitro bool }. All speeds in world units per second.
export function stepCar(state, car, input, dt, cars) {
  const wet = isWet(car.s);
  const grip = gripOf(car, wet);
  const ahead = curveAhead(car.s, 14);
  const corner = Math.abs(ahead);
  // Corner speed limit: tighter corner, slower — scaled by grip.
  const cornerCap = CONFIG.playerMaxSpeed * (1 - corner * 0.085) * (0.55 + 0.45 * grip);
  let target = CONFIG.playerMaxSpeed * car.skill;
  if (input.brake > 0) target = Math.min(target, cornerCap * 0.55);
  else target = Math.min(target, cornerCap * 1.15 + 350);
  if (input.nitro && car.nitro > 0 && !car.finished) {
    target += CONFIG.nitroBoost;
    car.nitro = Math.max(0, car.nitro - CONFIG.nitroDrain * dt);
    car.heat = Math.min(100, car.heat + CONFIG.heatNitroGain * dt);
  } else {
    car.nitro = Math.min(100, car.nitro + CONFIG.nitroRegen * dt);
  }
  const accel = input.brake > 0 ? CONFIG.playerBrake : CONFIG.playerAccel;
  if (car.speed < target) car.speed = Math.min(target, car.speed + accel * grip * dt);
  else car.speed = Math.max(target, car.speed - accel * 0.6 * dt);
  // Off the road: heavy drag.
  if (Math.abs(car.lat) > 1) {
    car.speed = Math.max(0, car.speed - CONFIG.offRoadDecel * dt);
    car.offRoad = true;
  } else car.offRoad = false;
  // Steering: lateral position follows the input, faster at speed.
  car.lat += input.steer * dt * (1.6 + car.speed / 2600);
  car.lat = Math.max(-1.35, Math.min(1.35, car.lat));
  // Drift: only while steering hard on a corner. Builds heat, wear,
  // and score — the risk that pays.
  car.drifting = input.drift && corner > 1.0 && car.speed > 500;
  if (car.drifting) {
    car.heat = Math.min(100, car.heat + CONFIG.heatDriftGain * dt);
    car.wear = Math.min(1, car.wear + CONFIG.wearDriftGain * dt);
    car.score += CONFIG.driftScore * car.speed * dt * 0.001;
  } else {
    car.heat = Math.max(20, car.heat - CONFIG.heatCool * dt);
  }
  car.wear = Math.min(1, car.wear + CONFIG.wearBaseGain * dt * (car.speed / 2000));
  car.spinRisk = Math.round(Math.max(0, (car.wear * 0.7 + (car.heat > 85 ? 0.3 : 0)) * 100));
  // Draft: tucked behind a rival, closer than 900 units — free speed
  // and points, the slipstream the game is named for.
  let drafted = false;
  for (const other of cars) {
    if (other === car || other.finished) continue;
    const gap = (other.s - car.s + TRACK_LENGTH) % TRACK_LENGTH;
    if (gap > 0 && gap < CONFIG.draftRange && Math.abs(other.lat - car.lat) < 0.5) {
      drafted = true;
      break;
    }
  }
  if (drafted && car.speed > 1400) {
    car.speed = Math.min(car.speed + CONFIG.draftBonus * dt, target + CONFIG.draftBonus);
    car.draftTime += dt;
    car.score += 0.35 * dt * 10;
  }
  car.s += car.speed * dt;
  car.score += car.speed * dt * 0.0016;
  // Lap bookkeeping.
  const lap = Math.floor(car.s / TRACK_LENGTH) + 1;
  if (lap !== car.lap && car.s > 0) {
    if (car.lap >= 1 && state.timeMs - car.lapStartMs > 5000) {
      const lapMs = state.timeMs - car.lapStartMs;
      if (!car.bestLapMs || lapMs < car.bestLapMs) car.bestLapMs = lapMs;
    }
    car.lap = lap;
    car.lapStartMs = state.timeMs;
    if (car.isPlayer && lap > CONFIG.laps) {
      car.finished = true;
      car.finishMs = state.timeMs;
    }
  }
}

export function stepRace(state, playerInput, dt) {
  const inputs = new Map();
  inputs.set(state.player, playerInput);
  for (const car of state.cars) {
    if (car.isPlayer) continue;
    inputs.set(car, rivalInput(state, car, dt));
  }
  // Overtake counting: remember order before the step.
  const before = raceOrder(state).map((c) => c.name);
  for (const car of state.cars) {
    if (!car.finished) stepCar(state, car, inputs.get(car), dt, state.cars);
  }
  const after = raceOrder(state).map((c) => c.name);
  for (const car of state.cars) {
    const b = before.indexOf(car.name);
    const a = after.indexOf(car.name);
    if (a < b) {
      car.overtakes += b - a;
      if (car.isPlayer) car.score += CONFIG.overtakeScore * (b - a);
    }
  }
  state.rain = isWet(state.player.s);
  if (state.player.finished && !state.raceOver) {
    state.raceOver = true;
    state.mode = 'finish';
    for (const car of state.cars) {
      if (!car.finished) {
        car.finished = true;
        car.finishMs = state.timeMs + Math.round(((car.s - state.player.s + TRACK_LENGTH) % TRACK_LENGTH) / Math.max(1, car.speed) * 1000);
      }
    }
  }
}

// Player autopilot: brakes late for corners, drifts them, drafts on
// straights, spends nitro on the last straight of lap 3.
export function autopilotInput(state) {
  const p = state.player;
  const ahead = curveAhead(p.s, 14);
  const corner = Math.abs(ahead);
  const wet = isWet(p.s);
  const input = { steer: 0, gas: 1, brake: 0, drift: false, nitro: false };
  // Steer toward the racing line: inside of the coming corner.
  const line = ahead > 0.5 ? 0.45 : ahead < -0.5 ? -0.45 : 0;
  input.steer = Math.max(-1, Math.min(1, (line - p.lat) * 1.4));
  if (corner > 2.2 && p.speed > 1500) input.brake = 1;
  if (corner > 1.2 && p.speed > 900 && p.heat < 88) input.drift = true;
  // Nitro: last straight of the final lap, or a long dry straight.
  const inFinalStraight = p.lap >= 3 && p.s % TRACK_LENGTH > TRACK_LENGTH * 0.86;
  if (p.nitro > 15 && (inFinalStraight || (corner < 0.6 && !wet && p.speed > 1900))) input.nitro = true;
  return input;
}

// Race order: by total distance (laps + s), finished cars first by time.
export function raceOrder(state) {
  return [...state.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishMs - b.finishMs;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.s - a.s;
  });
}

export function raceStandings(state) {
  return raceOrder(state);
}

export function formatLap(ms) {
  if (!ms) return '—';
  const m = Math.floor(ms / 60000);
  const s = ((ms % 60000) / 1000).toFixed(3);
  return m + ':' + (Number(s) < 10 ? '0' : '') + s;
}

export function kmh(speed) {
  return Math.round(speed * 0.115);
}

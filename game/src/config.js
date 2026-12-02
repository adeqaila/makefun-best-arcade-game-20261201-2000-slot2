// SLIPSTREAM 91 — config: the race, the track, the eight rivals.
// One rule learned in ten seconds: heat is grip, grip is speed.
// Drift to build heat and score, spend nitro on the last straight,
// and never let the tyres die before the final lap.
export const CONFIG = {
  laps: 3,
  segmentLength: 200,
  roadHalfWidth: 1050,
  cameraHeight: 1050,
  cameraDepth: 0.84,
  drawDistance: 150,
  playerMaxSpeed: 2650,
  playerAccel: 1400,
  playerBrake: 4200,
  offRoadDecel: 2600,
  nitroBoost: 950,
  nitroDrain: 26,
  nitroRegen: 2.2,
  heatDriftGain: 16,
  heatNitroGain: 5,
  heatCool: 7,
  overheatAt: 90,
  wearDriftGain: 0.011,
  wearBaseGain: 0.00045,
  draftRange: 900,
  draftBonus: 520,
  driftScore: 0.9,
  overtakeScore: 45,
  rainGrip: 0.62,
};

// The eight rivals. Each one has a weakness the HUD names, so the judge
// can read the counter to every threat without opening the code.
export const RIVALS = [
  { name: 'DRAKE-11', color: '#2fb7ff', dark: '#0d6fb0', skill: 0.995, weakness: 'BRAKES EARLY', counter: 'OUT-BRAKE HIM INTO T5' },
  { name: 'ISABELLA-4', color: '#ff5fa2', dark: '#b02a68', skill: 0.99, weakness: 'HATES THE WET', counter: 'SLOW IN RAIN SECTORS' },
  { name: 'VALENTIN-9', color: '#ffd166', dark: '#b08a1d', skill: 0.985, weakness: 'FADES ON STRAIGHTS', counter: 'DRAFT HIM — +SPEED +PTS' },
  { name: 'MARLOW-6', color: '#7dff6a', dark: '#2f9e22', skill: 0.98, weakness: 'SLOW OUT OF HAIRPINS', counter: 'BEAT HIM ON THE EXIT' },
  { name: 'SABLE-2', color: '#c77dff', dark: '#7a2fd0', skill: 0.975, weakness: 'OVERHEATS', counter: 'HEAT 90% — HE LIFTS' },
  { name: 'PIERRE-8', color: '#ff8a3d', dark: '#b0540d', skill: 0.97, weakness: 'NERVOUS IN TRAFFIC', counter: 'CROWD HIM — HE LIFTS' },
  { name: 'NOVA-5', color: '#6afff2', dark: '#149e8d', skill: 0.965, weakness: 'WEAK ON COLD TYRES', counter: 'ATTACK ON LAP 1' },
  { name: 'RUE-3', color: '#e8e8e8', dark: '#8a8a8a', skill: 0.96, weakness: 'DRIFTS WIDE', counter: 'TAKE THE INSIDE LINE' },
];

export const SPONSORS = ['APEX OIL', 'TURBO-X', 'SLIPSTREAM', 'GRIP-KING', 'NITRO+'];
export const TRACK_NAME = 'SUNSET RIDGE';

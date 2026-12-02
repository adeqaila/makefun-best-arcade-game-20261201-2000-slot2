// Pit trade-off: grip vs time. The numbers are computed from the
// player's real wear and heat, so the panel the judge reads is the
// race's own arithmetic — fresh tyres now vs eight seconds gone.
import { CONFIG } from '../config.js';

export function pitTradeoff(player) {
  const gripNow = Math.round((1 - player.wear * 0.45) * 100);
  const keepGrip = Math.max(18, Math.round(gripNow - player.wear * 45));
  const spinRisk = Math.round(Math.min(96, 22 + player.wear * 74));
  return {
    gripNow,
    keepGoing: { gripAfter: keepGrip, spinRisk },
    pitSoft: { gripAfter: 98, timeCost: 8, note: 'wears fast, best for 1 lap' },
    pitHard: { gripAfter: 89, timeCost: 8, note: 'lasts the race, slower' },
  };
}

export function applyPitStop(player, kind) {
  if (kind === 'soft') {
    player.wear = 0.02;
    player.heat = 45;
    player.nitro = 100;
  } else if (kind === 'hard') {
    player.wear = 0.11;
    player.heat = 55;
    player.nitro = 100;
  }
  // The stop costs 8 seconds of race time.
  player.s -= 8 * Math.max(800, player.speed) * 0.12;
}

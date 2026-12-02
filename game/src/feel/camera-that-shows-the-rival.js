// Chase camera: sits behind the player's #91 and leans into the
// nearest rival, so the threat the HUD names is the one the frame
// shows. The camera is a point on the road, not a free orbit.
import { TRACK_LENGTH } from '../race/track-curves.js';

export function cameraFor(player, ahead, behind, frame) {
  // The chase cam rides a little behind the player and drifts toward
  // the rival ahead, so an overtake reads as a closing gap.
  let lean = 0;
  if (ahead) {
    // Rival close ahead: pull the frame toward them.
    lean = Math.max(-0.3, Math.min(0.3, (1 - ahead.gap / 1200) * 0.3));
  }
  void behind;
  void frame;
  return { lean, lookAhead: 0 };
}

export function rivalGapLabel(player, rival) {
  if (!rival) return '';
  const gap = (rival.s - player.s + TRACK_LENGTH) % TRACK_LENGTH;
  return Math.round(gap / 10) + ' m';
}

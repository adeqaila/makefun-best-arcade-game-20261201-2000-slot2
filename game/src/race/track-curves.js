// SUNSET RIDGE — the track. A loop of segments with a curve, an
// elevation and a surface each; the sim reads them for grip, and the
// photo scenes are staged on its corners and straights. Two rain
// sectors (T7 and the back straight) drop grip to 62% and turn on
// the spray.
import { CONFIG } from '../config.js';

const SEG = CONFIG.segmentLength;

// Sections: [segments, curve, climb, wet, wall, trees]
// curve: -6..6 (negative = left), climb: metres of rise over the section.
const SECTIONS = [
  [34, 0, 0, false, false, true],   // start/finish straight, grandstand
  [26, 2, 6, false, true, true],    // T1-T2 right sweeper, stone wall left
  [18, 0, -4, false, false, true],  // downhill straight
  [16, -5, 8, false, true, false],  // T5 HAIRPIN left, wall
  [22, 0, 0, true, false, true],    // T6-T7 RAIN straight, wet
  [24, -2, -6, true, false, false], // T7 left, rain continues
  [20, 0, 10, false, true, true],   // climb, wall left
  [18, 4, 0, false, false, true],   // T9 right hairpin
  [26, 0, -8, false, false, true],  // back straight, downhill
  [22, 3, 4, false, true, false],   // T11 right, wall
  [16, 0, 0, false, false, true],   // final straight
];

export function buildTrack() {
  const segments = [];
  let y = 0;
  let totalCurve = 0;
  for (const [count, curve, climb, wet, wall, trees] of SECTIONS) {
    for (let i = 0; i < count; i += 1) {
      const t = count === 1 ? 0 : i / (count - 1);
      const dy = climb / count;
      segments.push({
        index: segments.length,
        curve,
        y,
        wet,
        wall,
        trees,
        // Smooth the curve in and out at section edges.
        ease: Math.sin(Math.min(1, Math.max(0, t)) * Math.PI),
      });
      y += dy;
      totalCurve += curve;
    }
  }
  // Close the loop: the last climb must return to the start height.
  const drop = y / segments.length;
  segments.forEach((s) => { s.y -= drop * s.index; });
  return { segments, length: segments.length * SEG, count: segments.length };
}

export const TRACK = buildTrack();
export const TRACK_LENGTH = TRACK.length;

// Segment at a distance s (wraps around the loop).
export function segmentAt(s) {
  const n = TRACK.count;
  const i = Math.floor(s / SEG) % n;
  return TRACK.segments[(i + n) % n];
}

// Curve value a few segments ahead — the autopilot and the player both
// brake for it. Returns -6..6.
export function curveAhead(s, aheadSegs) {
  const seg = segmentAt(s + aheadSegs * SEG);
  return seg.curve * seg.ease;
}

// Is the road wet at distance s?
export function isWet(s) {
  return segmentAt(s).wet;
}

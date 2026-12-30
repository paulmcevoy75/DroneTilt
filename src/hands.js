// Hand measurements for miditilt, from MediaPipe Hand Landmarker's 21 points per hand.
// Everything is from the player's point of view (as in a mirror): moving your right hand to
// your right makes x go up; raising it makes y go up.
//   x, y   — where the palm is (0…1 across and up the picture)
//   pinch  — thumb tip to index tip: 0 apart … 1 touching
//   open   — 0 fist … 1 open hand
//   twist  — turning the hand like a knob: 0 leaning left … 0.5 upright … 1 leaning right
//   near   — how close the hand is to the camera: 0 far … 1 close
// and events with some hysteresis so they don't chatter: pinch, fist, palm (open hand), in (hand seen).

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const PALM = [0, 5, 9, 13, 17];
const TIPS = [8, 12, 16, 20];

export function handFeatures(lm, aspect = 4 / 3) {
  const d = (a, b) => Math.hypot((a.x - b.x) * aspect, a.y - b.y);
  const size = d(lm[0], lm[9]) || 1e-3; // wrist to middle-finger knuckle
  let px = 0, py = 0;
  for (const i of PALM) { px += lm[i].x; py += lm[i].y; }
  px /= PALM.length; py /= PALM.length;
  const x = clamp01((1 - px - 0.08) / 0.84); // a little margin at the edges of the picture
  const y = clamp01((1 - py - 0.08) / 0.84);
  const pinchD = d(lm[4], lm[8]) / size;
  let fold = 0;
  for (const t of TIPS) fold += d(lm[t], lm[0]) / size;
  fold /= TIPS.length;
  const open = clamp01((fold - 1.0) / 0.8);
  // A fist brings the thumb to the index too — that isn't a pinch.
  const pinch = open < 0.3 ? 0 : clamp01((0.8 - pinchD) / 0.55);
  const ang = (Math.atan2(-(lm[9].x - lm[0].x) * aspect, -(lm[9].y - lm[0].y)) * 180) / Math.PI;
  const twist = clamp01(0.5 + ang / 120);
  const near = clamp01((size - 0.1) / 0.3);
  return { x, y, pinch, open, twist, near, size, raw: px };
}

// Which hand is which. The camera picture isn't mirrored, so MediaPipe's "Left" is your right hand.
export function sideOf(label, swap) {
  const right = label === 'Left';
  return right !== !!swap ? 'R' : 'L';
}

const HYST = {
  pinch: { key: 'pinch', on: (v) => v > 0.72, off: (v) => v < 0.45 },
  fist: { key: 'open', on: (v) => v < 0.18, off: (v) => v > 0.38 },
  palm: { key: 'open', on: (v) => v > 0.86, off: (v) => v < 0.66 }
};
export const HAND_KEYS = ['x', 'y', 'pinch', 'open', 'twist', 'near'];

/** Smooths each hand and turns it into values and on/off events. */
export class HandState {
  constructor(onEvent) {
    this.onEvent = onEvent; // (name, 'on' | 'off') e.g. ('R.pinch', 'on')
    this.h = { R: null, L: null };
  }

  /** hands: [{ side: 'R'|'L', f: handFeatures(...) }] for one frame. */
  update(hands, now) {
    const seen = new Set();
    for (const { side, f } of hands) {
      if (seen.has(side)) continue;
      seen.add(side);
      let s = this.h[side];
      if (!s) {
        s = this.h[side] = { v: { ...f }, ev: {}, lastSeen: now };
        this.onEvent(`${side}.in`, 'on');
      } else {
        const k = Math.min(1, (now - s.lastSeen) / 120) * 0.6 + 0.25; // steadier when frames come quickly
        for (const key of HAND_KEYS) s.v[key] += (f[key] - s.v[key]) * k;
        s.lastSeen = now;
      }
      for (const [name, h] of Object.entries(HYST)) {
        const v = s.v[h.key];
        if (!s.ev[name] && h.on(v)) { s.ev[name] = true; this.onEvent(`${side}.${name}`, 'on'); }
        else if (s.ev[name] && h.off(v)) { s.ev[name] = false; this.onEvent(`${side}.${name}`, 'off'); }
      }
    }
    // A hand out of sight for a moment is gone: let go of anything it was holding.
    for (const side of ['R', 'L']) {
      const s = this.h[side];
      if (s && !seen.has(side) && now - s.lastSeen > 350) this.drop(side);
    }
  }

  drop(side) {
    const s = this.h[side];
    if (!s) return;
    for (const name of Object.keys(s.ev)) if (s.ev[name]) this.onEvent(`${side}.${name}`, 'off');
    this.h[side] = null;
    this.onEvent(`${side}.in`, 'off');
  }

  clear() { this.drop('R'); this.drop('L'); }

  /** Current value of e.g. 'R.y', or null when that hand isn't seen. */
  value(id) {
    const [side, key] = id.split('.');
    const s = this.h[side];
    return s ? s.v[key] : null;
  }
}

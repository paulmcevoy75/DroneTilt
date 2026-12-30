// Voice leading: picks one 4-voice upper voicing (plus a bass note) for every
// chord so that the whole progression moves as smoothly as possible.
//
// 1. For each chord, enumerate every 4-note voicing in a comfortable register
//    that contains all the needed chord tones.
// 2. Score each voicing on its own (spacing, doubling, register).
// 3. Run a shortest-path (Viterbi) search across the progression where the
//    cost of moving between voicings is how far each voice travels, plus
//    penalties for leaps and parallel fifths/octaves.
// 4. If the progression loops, the last chord also has to lead smoothly back
//    into the first, so the search is repeated for each possible first voicing.

import { stepPitches } from './steps.js';

export const UPPER_LOW = 50; // D3
export const UPPER_HIGH = 79; // G5
export const BASS_LOW = 33; // A1
const BASS_HIGH = 49; // C#3
const VOICES = 4;
const KEEP = 40; // best candidates kept per chord

function staticCost(v, info) {
  const { required, rootPc } = info;
  let cost = 0;
  const span = v[3] - v[0];
  cost += Math.max(0, span - 14) * 0.6;
  for (let i = 0; i < 3; i++) {
    const gap = v[i + 1] - v[i];
    if (gap === 1) cost += 2.5; // semitone cluster
    if (gap > 9) cost += (gap - 9) * 0.4; // holes in the texture
    if (gap < 3 && v[i] < 57) cost += 2; // muddy close interval down low
  }
  if (required.length < VOICES) {
    // Some tone is doubled. Prefer the root, then fifth; avoid doubling the third.
    const counts = {};
    v.forEach((n) => (counts[n % 12] = (counts[n % 12] || 0) + 1));
    for (const [pcStr, c] of Object.entries(counts)) {
      if (c < 2) continue;
      const iv = (Number(pcStr) - rootPc + 12) % 12;
      if (iv === 0) cost += 0;
      else if (iv === 7) cost += 0.6;
      else if (iv === 3 || iv === 4) cost += 2.5;
      else cost += 1.2;
    }
  }
  const mean = (v[0] + v[1] + v[2] + v[3]) / 4;
  cost += Math.abs(mean - 64) * 0.15; // stay centred around E4
  return cost;
}

function candidatesFor(step) {
  const p = stepPitches(step);
  const required = p.required;
  const allowed = new Set(p.allowed);
  const info = { required, rootPc: p.bassPc };
  const notes = [];
  for (let m = UPPER_LOW; m <= UPPER_HIGH; m++) if (allowed.has(m % 12)) notes.push(m);
  const out = [];
  const n = notes.length;
  for (let a = 0; a < n; a++)
    for (let b = a + 1; b < n; b++)
      for (let c = b + 1; c < n; c++)
        for (let d = c + 1; d < n; d++) {
          const v = [notes[a], notes[b], notes[c], notes[d]];
          if (v[3] - v[0] > 21) continue;
          const pcs = new Set(v.map((x) => x % 12));
          if (!required.every((pc) => pcs.has(pc))) continue;
          out.push({ notes: v, cost: staticCost(v, info) });
        }
  if (!out.length) {
    // Two-note chords (power chords) or odd cases: fall back to close position.
    const base = 60 + ((p.bassPc - 60) % 12 + 12) % 12;
    const v = required.map((pc) => base + ((pc - base) % 12 + 12) % 12);
    while (v.length < VOICES) v.push(v[v.length % required.length] + 12);
    v.sort((x, y) => x - y);
    out.push({ notes: v, cost: 0 });
  }
  out.sort((x, y) => x.cost - y.cost);
  return out.slice(0, KEEP);
}

function moveCost(a, b) {
  let cost = 0;
  for (let i = 0; i < VOICES; i++) {
    const d = Math.abs(a[i] - b[i]);
    cost += d;
    if (d > 4) cost += (d - 4) * 0.8; // discourage leaps
  }
  // Parallel perfect fifths / octaves between any pair of voices.
  for (let i = 0; i < VOICES; i++)
    for (let j = i + 1; j < VOICES; j++) {
      const before = (a[j] - a[i]) % 12;
      const after = (b[j] - b[i]) % 12;
      const moved = a[i] !== b[i];
      if (moved && before === after && (before === 0 || before === 7)) cost += 1.5;
    }
  return cost;
}

function solvePath(cands, startIdx, loop) {
  // Viterbi from a fixed first voicing (or any, when startIdx is null).
  const n = cands.length;
  let prevCost = cands[0].map((c, i) =>
    startIdx === null || i === startIdx ? c.cost : Infinity
  );
  const back = [];
  for (let k = 1; k < n; k++) {
    const cur = cands[k];
    const costs = new Array(cur.length).fill(Infinity);
    const ptr = new Array(cur.length).fill(0);
    for (let j = 0; j < cur.length; j++) {
      for (let i = 0; i < cands[k - 1].length; i++) {
        if (prevCost[i] === Infinity) continue;
        const c = prevCost[i] + moveCost(cands[k - 1][i].notes, cur[j].notes) + cur[j].cost;
        if (c < costs[j]) { costs[j] = c; ptr[j] = i; }
      }
    }
    back.push(ptr);
    prevCost = costs;
  }
  let best = Infinity;
  let bestLast = 0;
  for (let j = 0; j < prevCost.length; j++) {
    let c = prevCost[j];
    if (loop && startIdx !== null) c += moveCost(cands[n - 1][j].notes, cands[0][startIdx].notes);
    if (c < best) { best = c; bestLast = j; }
  }
  const path = [bestLast];
  for (let k = n - 2; k >= 0; k--) path.unshift(back[k][path[0]]);
  return { cost: best, path };
}

function chooseBass(chords) {
  let prev = 40;
  return chords.map((ch) => {
    const pc = stepPitches(ch).bassPc;
    let best = null;
    for (let m = BASS_LOW; m <= BASS_HIGH; m++) {
      if (m % 12 !== pc) continue;
      const score = Math.abs(m - prev) + Math.abs(m - 41) * 0.3;
      if (best === null || score < best.score) best = { m, score };
    }
    prev = best.m;
    return best.m;
  });
}

/**
 * @param {Array} chords  [{root, quality, bass}]
 * @param {boolean} loop  whether the last chord returns to the first
 * @returns {Array<{bass:number, upper:number[]}>}
 */
export function voiceLead(chords, loop = true) {
  if (!chords.length) return [];
  const cands = chords.map(candidatesFor);
  let result;
  if (loop && chords.length > 1) {
    result = { cost: Infinity };
    for (let s = 0; s < cands[0].length; s++) {
      const r = solvePath(cands, s, true);
      if (r.cost < result.cost) result = r;
    }
  } else {
    result = solvePath(cands, null, false);
  }
  const basses = chooseBass(chords);
  return result.path.map((ci, k) => ({ bass: basses[k], upper: cands[k][ci].notes.slice() }));
}

const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
export function midiName(m) {
  return NAMES[m % 12] + (Math.floor(m / 12) - 1);
}

/**
 * Move one upper voice to a neighbouring note of the step (used while a scale
 * or a large note set is playing, so the harmony slowly shifts inside it).
 */
export function wanderVoicing(v, step) {
  const { allowed } = stepPitches(step);
  const set = new Set(allowed);
  const upper = v.upper.slice();
  const order = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
  for (const i of order) {
    const cur = upper[i];
    const options = [];
    for (let d = -4; d <= 4; d++) {
      if (!d) continue;
      const m = cur + d;
      if (m < UPPER_LOW || m > UPPER_HIGH || !set.has(((m % 12) + 12) % 12)) continue;
      if (upper.includes(m)) continue;
      const others = upper.filter((_, k) => k !== i).concat(m).sort((a, b) => a - b);
      let ok = true;
      for (let k = 1; k < others.length; k++) if (others[k] - others[k - 1] < 2) ok = false;
      if (others[others.length - 1] - others[0] > 22) ok = false;
      if (ok) options.push(m);
    }
    if (options.length) {
      // Prefer small steps.
      options.sort((a, b) => Math.abs(a - cur) - Math.abs(b - cur));
      const pick = options[Math.random() < 0.7 ? 0 : Math.floor(Math.random() * options.length)];
      upper[i] = pick;
      return { bass: v.bass, upper };
    }
  }
  return v;
}

/**
 * Voice one new step smoothly from the voicing that is sounding now
 * (used by the random-chord mode, where there is no fixed progression).
 */
export function voiceFrom(prev, step) {
  const cands = candidatesFor(step);
  let best = cands[0];
  let bestCost = Infinity;
  for (const c of cands) {
    const cost = c.cost + (prev ? moveCost(prev.upper, c.notes) : 0);
    if (cost < bestCost) { bestCost = cost; best = c; }
  }
  const pc = stepPitches(step).bassPc;
  const ref = prev ? prev.bass : 40;
  let bass = null;
  for (let m = BASS_LOW; m <= 49; m++) {
    if (m % 12 !== pc) continue;
    const score = Math.abs(m - ref) + Math.abs(m - 41) * 0.3;
    if (bass === null || score < bass.score) bass = { m, score };
  }
  return { bass: bass.m, upper: best.notes.slice() };
}

// A progression is a list of "steps". Each step is one of:
//   { type: 'chord', root, quality, bass, spelling }
//   { type: 'notes', pcs: [..], name }              — any notes you like
//   { type: 'scale', root, scale: id | 'custom', pcs?: [..] } — notes wander inside the scale
import { chordSymbol, chordIntervals, noteName } from './chords.js';
import { scaleById } from './scales.js';

export function stepType(step) {
  return step.type || 'chord';
}

// Importance of each chord tone for a 4-voice upper structure (bass plays the root).
function toneRank(iv, ivs) {
  const has = (x) => ivs.includes(x);
  const third = has(3) || has(4);
  if (iv === 3 || iv === 4) return 0;
  if (iv === 5) return third ? 6 : 0; // sus4 replaces the third
  if (iv === 2) return third ? 5 : 0; // sus2
  if (iv === 10 || iv === 11) return 1;
  if (iv === 9) return has(6) && has(3) && !has(10) ? 1 : 3; // dim7's 7th vs 6th
  if ([13, 15, 18, 20].includes(iv)) return 2; // alterations: ♭9 ♯9 ♯11 ♭13
  if (iv === 6 || iv === 8) return 2; // ♭5 ♯5
  if (iv === 21) return 3; // 13
  if (iv === 14) return 4; // 9
  if (iv === 17) return 5; // 11
  if (iv === 7) return 7; // 5th
  if (iv === 0) return 8; // root
  return 6;
}

/**
 * Pitch information for voicing a step.
 * required: up to 4 pitch classes the upper voices must contain (in priority order)
 * allowed:  every pitch class that belongs to the step
 * bassPc:   pitch class for the bass voice
 * wander:   true when the upper voices should drift around inside the set
 */
export function stepPitches(step) {
  const type = stepType(step);
  if (type === 'chord') {
    const ivs = chordIntervals(step);
    const ranked = [...ivs].sort((a, b) => toneRank(a, ivs) - toneRank(b, ivs));
    const seen = new Set();
    const required = [];
    for (const iv of ranked) {
      const pc = (step.root + iv) % 12;
      if (seen.has(pc)) continue;
      seen.add(pc);
      if (required.length < 4) required.push(pc);
    }
    // Triads: include the root among the upper voices.
    const allowed = [...new Set(ivs.map((i) => (step.root + i) % 12))];
    return { required, allowed, bassPc: step.bass ?? step.root, wander: false };
  }
  if (type === 'notes') {
    const pcs = [...new Set(step.pcs || [])].sort((a, b) => a - b);
    if (!pcs.length) return { required: [0], allowed: [0], bassPc: 0, wander: false };
    const bassPc = step.bass ?? pcs[0];
    // "ordered" note sets list their most important notes first (after the bass).
    const required = pcs.length <= 4 ? pcs
      : step.ordered ? [...new Set(step.pcs)].filter((p) => p !== bassPc).slice(0, 4)
      : spreadPick(pcs, 4);
    return { required, allowed: pcs, bassPc, wander: pcs.length > 4 };
  }
  // scale
  const pcs = scalePcs(step);
  // Start from a stack of thirds inside the scale (3rd, 5th, 7th, 9th degrees).
  const n = pcs.length;
  const idx = n >= 7 ? [2, 4, 6, 1] : n === 6 ? [2, 4, 1, 5] : [1, 2, 3, 4];
  const required = [...new Set(idx.map((i) => pcs[i % n]))];
  return { required, allowed: pcs, bassPc: step.root, wander: true };
}

export function scalePcs(step) {
  const steps = step.scale === 'custom' ? step.pcs || [0] : scaleById(step.scale).steps;
  return [...new Set(steps.map((s) => (step.root + s) % 12))];
}

function spreadPick(pcs, k) {
  const out = [];
  for (let i = 0; i < k; i++) out.push(pcs[Math.floor((i * pcs.length) / k)]);
  return out;
}

/** { main, sub } labels for display. */
export function stepLabel(step) {
  const type = stepType(step);
  if (type === 'chord') return { main: chordSymbol(step), sub: '' };
  if (type === 'notes') {
    // Shown in letter order (A B C D E F G), whatever order the set was built in.
    const names = [...new Set(step.pcs || [])].sort((a, b) => ((a + 3) % 12) - ((b + 3) % 12)).map((p) => noteName(p)).join(' ');
    return step.name ? { main: step.name, sub: names } : { main: names || '—', sub: 'notes' };
  }
  const name = step.scale === 'custom' ? step.name || 'my scale' : scaleById(step.scale).name;
  // Short form for small spaces: "Altered (Super Locrian)" → "Altered".
  return { main: noteName(step.root), sub: name, short: name.replace(/\s*\(.*?\)\s*/g, ' ').trim() };
}

export function stepShortText(step) {
  const l = stepLabel(step);
  if (stepType(step) === 'notes') return l.main;
  const sub = l.short || l.sub;
  return sub ? `${l.main} ${sub}` : l.main;
}

export function transposeStep(step, semis) {
  const t = (x) => (x == null ? x : (((x + semis) % 12) + 12) % 12);
  const type = stepType(step);
  if (type === 'notes') return { ...step, pcs: (step.pcs || []).map(t), bass: t(step.bass) };
  if (type === 'scale') return { ...step, root: t(step.root), spelling: undefined };
  return { ...step, root: t(step.root), bass: t(step.bass), spelling: undefined };
}

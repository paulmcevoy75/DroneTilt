// Random chord generator.
//
// "Distance" between two chords combines how many notes they don't share and
// how far apart their roots are around the circle of fifths. The closeness
// slider (0 = near, 1 = far) sets the distance the next chord aims for, with
// some randomness so it never feels mechanical.
import { QUALITIES, chordPitchClasses, quality } from './chords.js';

const SIMPLE = ['', 'm', '7', 'maj7', 'm7', 'sus4', '7sus4', 'm7b5', '6', 'm6', 'add9', 'dim7'];
// Three-note chords only, in these proportions; each sometimes inverted (3rd or 5th in the bass).
const TRIADS = [['', 30, [4, 7]], ['m', 30, [3, 7]], ['sus2', 10, [null, 7]], ['sus4', 10, [null, 7]], ['dim', 10, [3, 6]], ['aug', 10, [null, null]]];

// Triads over bass notes: a triad above a bass note that isn't in it — the classic slash-chord
// sounds. [triad root above the bass (semitones), triad quality, how often]
const OVER_BASS = [
  [2, '', 3],      // D/C   lydian, open and bright
  [10, '', 3],     // B♭/C  9sus4, soul and gospel
  [7, '', 2],      // G/C   maj9 without the 3rd
  [2, 'm', 2],     // Dm/C  6/9 sus
  [4, 'm', 2],     // Em/C  maj7
  [7, 'm', 1.5],   // Gm/C  7sus2
  [11, 'm', 1],    // Bm/C  maj7♯11, dreamy
  [10, 'm', 1],    // B♭m/C phrygian sus
  [1, '', 1],      // D♭/C  phrygian, dark
  [3, 'm', 0.8],   // E♭m/C half-diminished
  [4, '', 0.8],    // E/C   maj7♯5
  [6, '', 0.5],    // F♯/C  the Petrushka chord
  [2, 'sus4', 0.8],// Dsus4/C
  [10, 'sus2', 0.8]// B♭sus2/C
];

const weighted = (list, w) => {
  const total = list.reduce((a, x) => a + w(x), 0);
  let r = Math.random() * total;
  for (const x of list) if ((r -= w(x)) <= 0) return x;
  return list[0];
};

// Inversions that make sense: the 3rd, 5th or 7th in the bass.
function invert(chord, odds) {
  if (/6\/?9/.test(chord.quality)) return chord; // "B♭6/9/D" would read badly
  const ivs = quality(chord.quality).intervals;
  const has = (x) => ivs.includes(x);
  const third = has(4) ? 4 : has(3) ? 3 : null;
  const fifth = has(7) ? 7 : has(6) ? 6 : has(8) ? 8 : null;
  const seventh = has(10) ? 10 : has(11) ? 11 : has(9) && has(6) && has(3) ? 9 : null;
  const r = Math.random();
  let iv = null;
  if (third != null && r < odds.third) iv = third;
  else if (fifth != null && r < odds.third + odds.fifth) iv = fifth;
  else if (seventh != null && r < odds.third + odds.fifth + odds.seventh) iv = seventh;
  if (iv != null) chord.bass = (chord.root + iv) % 12;
  return chord;
}
const INVERSIONS = {
  triads: { third: 0.18, fifth: 0.12, seventh: 0 },
  simple: { third: 0.15, fifth: 0.07, seventh: 0.08 },
  jazz: { third: 0.12, fifth: 0, seventh: 0.07 }
};

function pool(advanced) {
  return advanced ? QUALITIES.map((q) => q.id) : QUALITIES.filter((q) => q.basic).map((q) => q.id);
}

function fifthsApart(a, b) {
  // Steps around the circle of fifths (0–6).
  const pos = (pc) => (pc * 7) % 12;
  const d = Math.abs(pos(a) - pos(b));
  return Math.min(d, 12 - d);
}

export function chordDistance(a, b) {
  // The bass counts too (a triad over a bass note is a different sound from the triad alone).
  const A = new Set([...chordPitchClasses(a), ...(a.bass != null ? [a.bass] : [])]);
  const B = new Set([...chordPitchClasses(b), ...(b.bass != null ? [b.bass] : [])]);
  let shared = 0;
  for (const x of A) if (B.has(x)) shared++;
  const union = new Set([...A, ...B]).size;
  const noteDist = 1 - shared / union; // 0 = same notes, 1 = nothing shared
  const rootDist = fifthsApart(a.bass ?? a.root, b.bass ?? b.root) / 6; // 0 = same bass, 1 = tritone
  return noteDist * 0.6 + rootDist * 0.4;
}

/**
 * @param {object|null} from   the chord we're coming from
 * @param {number} far         0 (near) … 1 (far)
 * @param {Array} recent       recent chords to avoid repeating
 * @param {object} opts        { colours: 'triads' | 'overbass' | 'simple' | 'jazz' | 'all' }
 */
export function randomChord(from, far, recent = [], opts = {}) {
  const mode = opts.colours;
  const ids = mode === 'simple' ? SIMPLE : pool(mode === 'all');
  // The kind of chord is chosen first (so every kind turns up in its share), then the root
  // that sits at the right harmonic distance from the last chord.
  const tri = mode === 'triads' ? weighted(TRIADS, (t) => t[1]) : null;
  const ob = mode === 'overbass' ? weighted(OVER_BASS, (t) => t[2]) : null;
  const make = () => {
    const root = Math.floor(Math.random() * 12);
    if (ob) return { type: 'chord', root: (root + ob[0]) % 12, quality: ob[1], bass: root };
    const c = { type: 'chord', root, quality: tri ? tri[0] : ids[Math.floor(Math.random() * ids.length)], bass: null };
    return INVERSIONS[mode] ? invert(c, INVERSIONS[mode]) : c;
  };
  if (!from) return make();
  const target = 0.18 + far * 0.62; // near ≈ 0.18, far ≈ 0.8
  const spread = 0.06 + far * 0.05;
  const same = (x, y) => x.root === y.root && x.quality === y.quality && (x.bass ?? null) === (y.bass ?? null);
  let best = null;
  for (let i = 0; i < 160; i++) {
    const c = make();
    if (same(c, from) || recent.some((r) => same(r, c))) continue;
    const d = chordDistance(from, c);
    // Score: how close to the target distance, plus a little noise.
    const score = Math.abs(d - target) / spread + Math.random() * 0.8;
    if (!best || score < best.score) best = { c, score };
  }
  return (best || { c: make() }).c;
}

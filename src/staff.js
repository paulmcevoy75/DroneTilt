// The last few chords as written voicings on a grand staff (treble and bass), drawn in SVG.
// Each chord is a column of whole notes: the bass note on the bass staff, the upper voices on
// whichever staff suits them (middle C and up on the treble).

const SVGNS = 'http://www.w3.org/2000/svg';
const LETTERS = 'CDEFGAB';
// Pitch class → [letter index, accidental] for sharp and flat spellings.
const SHARPS = [[0, ''], [0, '♯'], [1, ''], [1, '♯'], [2, ''], [3, ''], [3, '♯'], [4, ''], [4, '♯'], [5, ''], [5, '♯'], [6, '']];
const FLATS = [[0, ''], [1, '♭'], [1, ''], [2, '♭'], [2, ''], [3, ''], [4, '♭'], [4, ''], [5, '♭'], [5, ''], [6, '♭'], [6, '']];

const GAP = 4; // half a staff space (one diatonic step), in SVG units
const TREBLE_BOTTOM = 30; // E4 as a diatonic step number (octave * 7 + letter)
const BASS_BOTTOM = 18; // G2
const Y_E4 = 74; // where the treble staff's bottom line sits
const BASS_DROP = 20; // extra room between the two staves
const yOf = (step, clef = 'treble') => Y_E4 - (step - TREBLE_BOTTOM) * GAP + (clef === 'bass' ? BASS_DROP : 0);

const NATURAL = [0, 2, 4, 5, 7, 9, 11];
const ACC = { '-2': '𝄫', '-1': '♭', '0': '', '1': '♯', '2': '𝄪' };
// Spell a note the way it reads in its chord: the 7th of C7 is B♭ (not A♯), the ♯11 a sharp,
// the ♭13 a flat. root = { pc, letter } of the chord; pcs = all pitch classes in it.
function spellInChord(midi, root, pcs) {
  const pc = ((midi % 12) + 12) % 12;
  const iv = (pc - root.pc + 12) % 12;
  const has = (x) => pcs.has((root.pc + x) % 12);
  const deg = { 0: 0, 1: 1, 2: 1, 3: has(4) ? 1 : 2, 4: 2, 5: 3, 6: has(7) ? 3 : 4, 7: 4, 8: has(7) || !has(4) ? 5 : 4, 9: 5, 10: 6, 11: 6 }[iv];
  const letter = (root.letter + deg) % 7;
  let diff = (pc - NATURAL[letter] + 12) % 12;
  if (diff > 6) diff -= 12;
  if (Math.abs(diff) > 2) return null;
  const octave = Math.floor((midi - diff) / 12) - 1;
  return { step: octave * 7 + letter, acc: ACC[diff] };
}

function spell(midi, flats) {
  const [letter, acc] = (flats ? FLATS : SHARPS)[((midi % 12) + 12) % 12];
  const octave = Math.floor(midi / 12) - 1;
  return { step: octave * 7 + letter, acc };
}

const el = (name, attrs, text) => {
  const e = document.createElementNS(SVGNS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text != null) e.textContent = text;
  return e;
};

/**
 * @param {SVGSVGElement} svg
 * @param {Array<{label:string, bass:number, upper:number[], flats:boolean, root?:{pc:number, letter:number}}>} chords oldest first
 */
export function renderStaff(svg, chords, opts = {}) {
  const count = opts.count || 4;
  const colW = 64, left = 40, width = left + colW * count + 6, height = 196;
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.replaceChildren();
  // Staff lines: treble E4 G4 B4 D5 F5, bass G2 B2 D3 F3 A3.
  for (const [base, clef] of [[TREBLE_BOTTOM, 'treble'], [BASS_BOTTOM, 'bass']]) {
    for (let k = 0; k < 5; k++) {
      const y = yOf(base + k * 2, clef);
      svg.append(el('line', { x1: 6, x2: width - 4, y1: y, y2: y, class: 'st-line' }));
    }
  }
  svg.append(el('line', { x1: 6, x2: 6, y1: yOf(TREBLE_BOTTOM + 8), y2: yOf(BASS_BOTTOM, 'bass'), class: 'st-line' }));
  // Clefs (music font), placed on their staves.
  svg.append(el('text', { x: 9, y: yOf(TREBLE_BOTTOM + 2) + 1, class: 'st-clef treble' }, '𝄞'));
  svg.append(el('text', { x: 10, y: yOf(BASS_BOTTOM + 6, 'bass'), class: 'st-clef bass' }, '𝄢'));

  const list = chords.slice(-count);
  list.forEach((c, i) => {
    const x = left + colW * i + colW / 2;
    const newest = opts.highlight !== false && i === list.length - 1;
    const g = el('g', { class: newest ? 'st-chord now' : 'st-chord' });
    g.append(el('text', { x, y: 11, class: 'st-label', 'text-anchor': 'middle' }, c.label));
    const notes = [
      { midi: c.bass, clef: 'bass' },
      ...c.upper.map((m) => ({ midi: m, clef: m >= 60 ? 'treble' : 'bass' }))
    ].map((n) => {
      const pcs = new Set([c.bass, ...c.upper].map((m) => ((m % 12) + 12) % 12));
      return { ...n, ...((c.root && spellInChord(n.midi, c.root, pcs)) || spell(n.midi, c.flats)) };
    })
      .sort((a, b) => a.step - b.step);
    // A second apart: push the upper note of the pair to the right.
    let prev = null;
    for (const n of notes) {
      n.dx = prev && prev.clef === n.clef && n.step - prev.step === 1 && !prev.dx ? 9 : 0;
      prev = n;
    }
    // Ledger lines (middle C and beyond either staff).
    for (const n of notes) {
      const lines = [];
      if (n.clef === 'treble') {
        for (let s = TREBLE_BOTTOM - 2; s >= n.step; s -= 2) lines.push(s);
        for (let s = TREBLE_BOTTOM + 10; s <= n.step; s += 2) lines.push(s);
      } else {
        for (let s = BASS_BOTTOM + 10; s <= n.step; s += 2) lines.push(s);
        for (let s = BASS_BOTTOM - 2; s >= n.step; s -= 2) lines.push(s);
      }
      for (const s of lines) g.append(el('line', { x1: x - 8 + n.dx, x2: x + 8 + n.dx, y1: yOf(s, n.clef), y2: yOf(s, n.clef), class: 'st-line' }));
    }
    // Accidentals, staggered so close ones don't collide.
    let accCol = 0, lastAccStep = -99;
    for (const n of [...notes].reverse()) {
      if (!n.acc) continue;
      accCol = lastAccStep - n.step < 6 ? (accCol + 1) % 2 : 0;
      lastAccStep = n.step;
      g.append(el('text', { x: x - 11 - accCol * 7, y: yOf(n.step, n.clef) + 4, class: 'st-acc', 'text-anchor': 'middle' }, n.acc));
    }
    for (const n of notes) {
      g.append(el('ellipse', { cx: x + n.dx, cy: yOf(n.step, n.clef), rx: 4.9, ry: 3.5, class: 'st-note', transform: `rotate(-18 ${x + n.dx} ${yOf(n.step, n.clef)})` }));
    }
    svg.append(g);
  });
  if (!list.length) svg.append(el('text', { x: width / 2, y: height / 2, class: 'st-label', 'text-anchor': 'middle' }, 'Chords you play appear here'));
}

export const STAFF_LETTERS = LETTERS;

// The same drawing as a standalone SVG (with its own styles and music font), for the PDF.
import { MUSIC_FONT } from './musicfont.js';
const STANDALONE_CSS = `
@font-face { font-family: 'DT Music'; src: url(${MUSIC_FONT}) format('woff2'); }
.st-line { stroke: #000; stroke-width: 0.8; }
.st-clef { font-family: 'DT Music'; fill: #000; }
.st-clef.treble { font-size: 40px; } .st-clef.bass { font-size: 30px; }
.st-note { fill: #000; } .st-acc { font: 16px 'DT Music'; fill: #000; }
.st-label { font: 600 10px Helvetica, Arial, sans-serif; fill: #000; }
text { stroke: none; }`;
export function staffSvgMarkup(chords, count) {
  const svg = document.createElementNS(SVGNS, 'svg');
  renderStaff(svg, chords, { count, highlight: false });
  const style = document.createElementNS(SVGNS, 'style');
  style.textContent = STANDALONE_CSS;
  svg.prepend(style);
  svg.setAttribute('xmlns', SVGNS);
  return { markup: new XMLSerializer().serializeToString(svg), viewBox: svg.getAttribute('viewBox').split(' ').map(Number) };
}

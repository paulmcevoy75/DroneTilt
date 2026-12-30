// Chord vocabulary, spelling, and a forgiving text parser.
// Covers every chord type in iReal Pro plus common alternatives.

const SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
const DEFAULT = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];

export const MIN_CHORDS = 2;
export let MAX_CHORDS = 128;
export function setMaxChords(n) { MAX_CHORDS = n; }

// id = typed suffix (ASCII). Intervals in semitones above the root
// (values over 12 are extensions: 13=♭9 14=9 15=♯9 17=11 18=♯11 20=♭13 21=13).
// basic: shown without "Advanced chords". group: section in the advanced picker.
const Q = (id, intervals, group, basic = false, label) => ({ id, intervals, group, basic, label });
export const QUALITIES = [
  // Major
  Q('', [0, 4, 7], 'Major', true, 'Major'),
  Q('6', [0, 4, 7, 9], 'Major', true),
  Q('69', [0, 4, 7, 9, 14], 'Major', true, '6/9'),
  Q('maj7', [0, 4, 7, 11], 'Major', true),
  Q('maj9', [0, 4, 7, 11, 14], 'Major', true),
  Q('maj13', [0, 4, 7, 11, 14, 21], 'Major'),
  Q('maj7#11', [0, 4, 7, 11, 18], 'Major'),
  Q('maj9#11', [0, 4, 7, 11, 14, 18], 'Major'),
  Q('maj13#11', [0, 4, 7, 11, 14, 18, 21], 'Major'),
  Q('add9', [0, 4, 7, 14], 'Major', true),
  Q('2', [0, 2, 4, 7], 'Major', false, 'add2'),
  Q('5', [0, 7], 'Major', false, '5 (power)'),
  // Minor
  Q('m', [0, 3, 7], 'Minor', true, 'Minor'),
  Q('m6', [0, 3, 7, 9], 'Minor', true),
  Q('m69', [0, 3, 7, 9, 14], 'Minor', false, 'm6/9'),
  Q('m7', [0, 3, 7, 10], 'Minor', true),
  Q('m9', [0, 3, 7, 10, 14], 'Minor', true),
  Q('m11', [0, 3, 7, 10, 14, 17], 'Minor', true),
  Q('m13', [0, 3, 7, 10, 14, 17, 21], 'Minor'),
  Q('mmaj7', [0, 3, 7, 11], 'Minor', false, 'm(maj7)'),
  Q('mmaj9', [0, 3, 7, 11, 14], 'Minor', false, 'm(maj9)'),
  Q('madd9', [0, 3, 7, 14], 'Minor', false, 'm(add9)'),
  Q('mb6', [0, 3, 7, 8], 'Minor', false, 'm♭6'),
  Q('m#5', [0, 3, 8], 'Minor', false, 'm♯5'),
  // Dominant
  Q('7', [0, 4, 7, 10], 'Dominant', true),
  Q('9', [0, 4, 7, 10, 14], 'Dominant', true),
  Q('11', [0, 7, 10, 14, 17], 'Dominant'),
  Q('13', [0, 4, 7, 10, 14, 21], 'Dominant', true),
  Q('7b9', [0, 4, 7, 10, 13], 'Altered dominant', true),
  Q('7#9', [0, 4, 7, 10, 15], 'Altered dominant', true),
  Q('7b13', [0, 4, 7, 10, 20], 'Altered dominant', true),
  Q('7alt', [0, 4, 10, 13, 15, 18, 20], 'Altered dominant', true, '7alt'),
  Q('7#11', [0, 4, 7, 10, 18], 'Altered dominant'),
  Q('7b5', [0, 4, 6, 10], 'Altered dominant'),
  Q('7#5', [0, 4, 8, 10], 'Altered dominant'),
  Q('7b9#11', [0, 4, 7, 10, 13, 18], 'Altered dominant'),
  Q('7b9b13', [0, 4, 7, 10, 13, 20], 'Altered dominant'),
  Q('7b9#5', [0, 4, 8, 10, 13], 'Altered dominant'),
  Q('7b9b5', [0, 4, 6, 10, 13], 'Altered dominant'),
  Q('7b9#9', [0, 4, 7, 10, 13, 15], 'Altered dominant'),
  Q('7#9#5', [0, 4, 8, 10, 15], 'Altered dominant'),
  Q('7#9b5', [0, 4, 6, 10, 15], 'Altered dominant'),
  Q('7#9#11', [0, 4, 7, 10, 15, 18], 'Altered dominant'),
  Q('7#9b13', [0, 4, 7, 10, 15, 20], 'Altered dominant'),
  Q('9#11', [0, 4, 7, 10, 14, 18], 'Altered dominant'),
  Q('9b5', [0, 4, 6, 10, 14], 'Altered dominant'),
  Q('9#5', [0, 4, 8, 10, 14], 'Altered dominant'),
  Q('9b13', [0, 4, 7, 10, 14, 20], 'Altered dominant'),
  Q('13#11', [0, 4, 7, 10, 14, 18, 21], 'Altered dominant'),
  Q('13b9', [0, 4, 7, 10, 13, 21], 'Altered dominant'),
  Q('13#9', [0, 4, 7, 10, 15, 21], 'Altered dominant'),
  // Suspended
  Q('sus4', [0, 5, 7], 'Suspended', true),
  Q('sus2', [0, 2, 7], 'Suspended', true),
  Q('7sus4', [0, 5, 7, 10], 'Suspended', true),
  Q('9sus4', [0, 5, 7, 10, 14], 'Suspended'),
  Q('13sus4', [0, 5, 7, 10, 14, 21], 'Suspended'),
  Q('7b9sus4', [0, 5, 7, 10, 13], 'Suspended'),
  Q('7b13sus4', [0, 5, 7, 10, 20], 'Suspended'),
  Q('7susadd3', [0, 4, 5, 7, 10], 'Suspended', false, '7sus(add3)'),
  // Diminished
  Q('dim', [0, 3, 6], 'Diminished', true),
  Q('dim7', [0, 3, 6, 9], 'Diminished', true),
  Q('m7b5', [0, 3, 6, 10], 'Diminished', true, 'm7♭5 (ø)'),
  Q('m9b5', [0, 3, 6, 10, 14], 'Diminished', false, 'm9♭5 (ø9)'),
  Q('m11b5', [0, 3, 6, 10, 14, 17], 'Diminished', false, 'm11♭5'),
  Q('dimmaj7', [0, 3, 6, 11], 'Diminished', false, 'dim(maj7)'),
  // Augmented
  Q('aug', [0, 4, 8], 'Augmented', true),
  Q('maj7#5', [0, 4, 8, 11], 'Augmented'),
  Q('maj9#5', [0, 4, 8, 11, 14], 'Augmented')
];

export const QUALITY_GROUPS = ['Major', 'Minor', 'Dominant', 'Altered dominant', 'Suspended', 'Diminished', 'Augmented'];
const QUALITY_BY_ID = Object.fromEntries(QUALITIES.map((q) => [q.id, q]));

export function quality(id) {
  return QUALITY_BY_ID[id] || QUALITY_BY_ID[''];
}

// Pretty suffix: ♭ ♯ and conventional spellings.
export function suffixLabel(id) {
  const special = {
    '': '', '69': '6/9', m69: 'm6/9', mmaj7: 'm(maj7)', mmaj9: 'm(maj9)', madd9: 'm(add9)',
    dimmaj7: 'dim(maj7)', '7susadd3': '7sus(add3)', '2': 'add2'
  };
  if (id in special) return special[id];
  return id.replace(/b(?=\d)/g, '♭').replace(/#/g, '♯');
}

export function qualityButtonLabel(q) {
  return q.label || suffixLabel(q.id);
}

// ---------- Aliases: every way people (and iReal Pro) write these ----------
const ALIASES = {};
for (const q of QUALITIES) {
  ALIASES[q.id] = q.id;
  ALIASES[suffixLabel(q.id).replace(/♭/g, 'b').replace(/♯/g, '#')] = q.id;
}
Object.assign(ALIASES, {
  maj: '', major: '', M: '', '^': 'maj7', '^7': 'maj7', 'Δ': 'maj7', 'Δ7': 'maj7', M7: 'maj7', ma7: 'maj7', j7: 'maj7', maj7: 'maj7',
  '^9': 'maj9', M9: 'maj9', '^13': 'maj13', M13: 'maj13', '^7#11': 'maj7#11', '^9#11': 'maj9#11', '^13#11': 'maj13#11',
  '^7#5': 'maj7#5', '^9#5': 'maj9#5', 'maj7+5': 'maj7#5', '+maj7': 'maj7#5',
  min: 'm', minor: 'm', '-': 'm', mi: 'm', '-6': 'm6', min6: 'm6', '-69': 'm69', 'm6/9': 'm69', '-7': 'm7', min7: 'm7', mi7: 'm7',
  '-9': 'm9', min9: 'm9', '-11': 'm11', min11: 'm11', '-13': 'm13', '-^7': 'mmaj7', 'mM7': 'mmaj7', 'm(maj7)': 'mmaj7', minmaj7: 'mmaj7',
  '-^9': 'mmaj9', 'mM9': 'mmaj9', '-add9': 'madd9', 'm(add9)': 'madd9', madd2: 'madd9', '-b6': 'mb6', '-#5': 'm#5', 'm+5': 'm#5',
  '-7b5': 'm7b5', h: 'm7b5', h7: 'm7b5', 'ø': 'm7b5', 'ø7': 'm7b5', 'min7b5': 'm7b5', '-9b5': 'm9b5', h9: 'm9b5', 'ø9': 'm9b5', '-11b5': 'm11b5',
  o: 'dim', '°': 'dim', dim: 'dim', o7: 'dim7', '°7': 'dim7', 'o^7': 'dimmaj7', 'dim(maj7)': 'dimmaj7',
  '+': 'aug', '#5': 'aug', aug5: 'aug', '+7': '7#5', aug7: '7#5', '7+5': '7#5', '7aug': '7#5', '7+': '7#5',
  dom7: '7', '7-5': '7b5', '7-9': '7b9', '7+9': '7#9', alt: '7alt', '7alt': '7alt', '7b6': '7b13', '7#9b6': '7#9b13',
  sus: 'sus4', '4': 'sus4', sus2: 'sus2', '7sus': '7sus4', sus7: '7sus4', '9sus': '9sus4', '13sus': '13sus4',
  '7b9sus': '7b9sus4', '7susb9': '7b9sus4', '7b13sus': '7b13sus4', '7susadd3': '7susadd3', '7sus(add3)': '7susadd3',
  add2: '2', '6/9': '69', '6add9': '69', '5': '5'
});

const LETTER_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function noteName(pc, spelling) {
  const p = ((pc % 12) + 12) % 12;
  if (spelling === 'sharp') return SHARP[p];
  if (spelling === 'flat') return FLAT[p];
  return DEFAULT[p];
}
export const rootButtonLabel = (pc) => DEFAULT[pc];

const NATURAL_PC = [0, 2, 4, 5, 7, 9, 11];
const ACC_MARK = { 0: '', 1: '♯', 2: '𝄪', 11: '♭', 10: '𝄫' };
const ACC_COST = { 0: 0, 1: 1, 11: 1, 2: 3, 10: 3 };
const LETTERS7 = 'CDEFGAB';
// A pitch class written on a given letter (e.g. pc 11 on C = C♭), with its cost in accidentals.
function onLetter(pc, letter) {
  const d = (((pc - NATURAL_PC[letter]) % 12) + 12) % 12;
  return d in ACC_MARK ? { name: LETTERS7[letter] + ACC_MARK[d], cost: ACC_COST[d] } : null;
}
// Which letter the bass sits on, counted up from the root's letter: a 3rd is two letters up, etc.
const DEGREE_OF = { 1: 1, 2: 1, 3: 2, 4: 2, 5: 3, 6: 4, 7: 4, 8: 4, 9: 5, 10: 6, 11: 6 };

/** A slash chord spelled the way a musician would write it: G♯m/B (not A♭m/C♭), B/D♯ (not B/E♭). */
function slashNames(chord) {
  const ivs = quality(chord.quality).intervals.map((i) => i % 12);
  const iv = (((chord.bass - chord.root) % 12) + 12) % 12;
  const inChord = ivs.includes(iv);
  // A typed spelling is preferred, but a much cleaner one wins (A♭m/B is better written G♯m/B).
  const typed = chord.spelling ? noteName(chord.root, chord.spelling) : null;
  const roots = [...new Set([typed, SHARP[chord.root], FLAT[chord.root], DEFAULT[chord.root]].filter(Boolean))];
  let best = null;
  for (const rn of roots) {
    const letter = LETTERS7.indexOf(rn[0]);
    const rootCost = rn.length > 1 ? 1 : 0;
    let bassOptions;
    if (inChord) {
      // Chord tone in the bass: spell it from the root (the 3rd of G♯m is B, of B major D♯).
      const o = onLetter(chord.bass, (letter + DEGREE_OF[iv]) % 7);
      bassOptions = o ? [o] : [];
    } else {
      // A bass outside the chord is spelled by its distance below the root (C over B♭, not A♯),
      // with the plain sharp and flat names as fallbacks.
      const below = (((chord.root - chord.bass) % 12) + 12) % 12;
      const o = onLetter(chord.bass, (letter - DEGREE_OF[below] + 7) % 7);
      bassOptions = [SHARP[chord.bass], FLAT[chord.bass]].map((n) => ({ name: n, cost: (n.length > 1 ? 1 : 0) + 0.4 }));
      if (o && o.cost < 2) bassOptions.unshift(o);
    }
    for (const b of bassOptions) {
      // Fewest accidentals; then sharps with sharps and flats with flats; then the usual root name.
      const mixed = rn.includes('♯') && b.name.includes('♭') || rn.includes('♭') && b.name.includes('♯') ? 0.5 : 0;
      const sameLetter = rn[0] === b.name[0] ? 0.6 : 0; // D♭/C reads better than C♯/C
      const pref = typed ? (rn === typed ? 0 : 0.6) : (rn === DEFAULT[chord.root] ? 0 : 0.1);
      const cost = rootCost + b.cost + mixed + sameLetter + pref;
      if (!best || cost < best.cost) best = { root: rn, bass: b.name, cost };
    }
  }
  return best || { root: noteName(chord.root, chord.spelling), bass: noteName(chord.bass, chord.spelling) };
}

export function chordSymbol(chord) {
  const suffix = suffixLabel(quality(chord.quality).id);
  if (chord.bass != null && chord.bass !== chord.root) {
    const n = slashNames(chord);
    return n.root + suffix + '/' + n.bass;
  }
  return noteName(chord.root, chord.spelling) + suffix;
}

export function chordIntervals(chord) {
  return quality(chord.quality).intervals;
}

export function chordPitchClasses(chord) {
  return chordIntervals(chord).map((i) => (chord.root + i) % 12);
}

function parseNote(str) {
  const m = /^([A-Ga-g])([#♯b♭]*)/.exec(str);
  if (!m) return null;
  let pc = LETTER_PC[m[1].toUpperCase()];
  let spelling;
  for (const acc of m[2]) {
    if (acc === '#' || acc === '♯') { pc += 1; spelling = 'sharp'; }
    else { pc -= 1; spelling = 'flat'; }
  }
  return { pc: ((pc % 12) + 12) % 12, spelling, length: m[0].length };
}

function lookupSuffix(raw) {
  let s = raw.trim().replace(/♭/g, 'b').replace(/♯/g, '#');
  const tries = [s, s.replace(/[()]/g, ''), s.replace(/[()]/g, '').replace(/,/g, '')];
  for (const t of tries) {
    if (t in ALIASES) return ALIASES[t];
    if (t.toLowerCase() in ALIASES) return ALIASES[t.toLowerCase()];
  }
  // Normalise iReal / shorthand prefixes and try again.
  let t = tries[2]
    .replace(/^-\^/, 'mmaj').replace(/^-/, 'm').replace(/^\^/, 'maj').replace(/^min/, 'm')
    .replace(/^Δ/, 'maj').replace(/^M(?=\d)/, 'maj').replace(/^h/, 'm7b5').replace(/^ø/, 'm7b5')
    .replace(/^o/, 'dim').replace(/^°/, 'dim').replace(/^\+/, 'aug')
    .replace(/sus$/, 'sus4').replace(/sus(?=[b#])/, 'sus4');
  if (t in ALIASES) return ALIASES[t];
  return undefined;
}

export function parseChord(token) {
  const t = token.trim();
  if (!t) return null;
  const root = parseNote(t);
  if (!root) return null;
  let rest = t.slice(root.length);
  let bass = null;
  const slash = rest.lastIndexOf('/');
  if (slash >= 0) {
    const b = parseNote(rest.slice(slash + 1));
    if (b && b.length === rest.length - slash - 1) {
      bass = b.pc;
      rest = rest.slice(0, slash);
    }
  }
  const id = lookupSuffix(rest);
  if (id !== undefined) return { type: 'chord', root: root.pc, quality: id, bass, spelling: root.spelling };
  // Not a name we know: build the chord from its parts, then use a matching known chord
  // type, or else keep it as exactly those notes under the name that was typed.
  const ivs = suffixIntervals(rest);
  if (!ivs) return null;
  const key = [...new Set(ivs.map((i) => i % 12))].sort((a, b) => a - b).join(',');
  const known = QUALITIES.find((q) => [...new Set(q.intervals.map((i) => i % 12))].sort((a, b) => a - b).join(',') === key);
  if (known) return { type: 'chord', root: root.pc, quality: known.id, bass, spelling: root.spelling };
  const pcs = [...new Set(ivs.map((i) => (root.pc + i) % 12))];
  const name = t.replace(/b(?=\d)/g, '♭').replace(/#/g, '♯').replace(/^([A-Ga-g])b/, '$1♭');
  return { type: 'notes', pcs, name: name[0].toUpperCase() + name.slice(1), bass: bass ?? root.pc, root: root.pc };
}

// Read a chord suffix part by part — e.g. "maj9#11", "-7b5", "7(b9,#11)", "m(add9)", "9sus4",
// "6/9", "7alt", "13no3", "ø", "°7", "+7" — into intervals above the root (or null).
export function suffixIntervals(raw) {
  let s = raw.replace(/♭/g, 'b').replace(/♯/g, '#').replace(/[()\[\]{},\s]/g, '').replace(/–|−/g, '-');
  let third = 4, fifth = 7;
  const add = new Set();
  let seventh = null; // 10 or 11
  let i = 0;
  const take = (re) => { const m = re.exec(s.slice(i)); if (m && m.index === 0) { i += m[0].length; return m; } return null; };
  // Quality at the start.
  let majFlag = false;
  if (take(/^(maj|Maj|MAJ|ma|Ma|Δ|\^|M(?=\d|$))/)) majFlag = true;
  else if (take(/^(min|mi|m(?!aj)|-)/)) third = 3;
  else if (take(/^(ø|h)/)) { third = 3; fifth = 6; seventh = 10; }
  else if (take(/^(dim|o|°)/)) { third = 3; fifth = 6; if (take(/^7/)) seventh = 9; }
  else if (take(/^(aug|\+)(?!\d)/)) fifth = 8;
  if (majFlag && i === s.length) seventh = 11; // "Δ" or "maj" alone means maj7
  // A minor-major chord: m(maj7), mM7, -Δ7, m^7.
  if (third === 3 && take(/^(maj|Maj|ma|M|Δ|\^)/)) majFlag = true;
  // The main number: 5 (power chord), 6, 6/9, 69, 7, 9, 11, 13.
  let m;
  if ((m = take(/^(6\/9|69)/))) { add.add(9); add.add(14); }
  else if ((m = take(/^(13|11|9|7|6|5)/))) {
    const n = Number(m[1]);
    if (n === 5) { third = null; }
    else if (n === 6) add.add(9);
    else {
      if (seventh == null) seventh = majFlag ? 11 : 10;
      if (n >= 9) add.add(14);
      if (n >= 11) { if (third === 3 || n === 11) add.add(17); }
      if (n >= 13) add.add(21);
    }
  } else if (majFlag && seventh == null) seventh = 11;
  // Everything after: alterations, add, sus, alt, no.
  while (i < s.length) {
    if ((m = take(/^alt/))) { if (seventh == null) seventh = 10; add.add(13); add.add(15); fifth = 6; add.add(20); continue; }
    if ((m = take(/^sus(2|4|24|42)?/))) { const k = m[1] || '4'; third = null; if (k.includes('2')) add.add(2); if (k.includes('4')) add.add(5); continue; }
    if ((m = take(/^(add|\/)?(2|4|6|9|11|13)/))) {
      if (m[1] === '/' && m[2] !== '9' && m[2] !== '6') return null; // a slash here would be a bass note, handled earlier
      add.add({ 2: 2, 4: 5, 6: 9, 9: 14, 11: 17, 13: 21 }[m[2]]);
      continue;
    }
    if ((m = take(/^([b#+-])(5|6|9|11|13)/))) {
      const up = m[1] === '#' || m[1] === '+';
      const d = m[2];
      if (d === '5') fifth = up ? 8 : 6;
      else if (d === '6' || d === '13') add.add(up ? 22 : 20);
      else if (d === '9') add.add(up ? 15 : 13);
      else if (d === '11') add.add(up ? 18 : 16);
      if (seventh == null && d !== '5' && d !== '6') seventh = 10; // C(b9) etc. imply a 7th
      continue;
    }
    if ((m = take(/^(no|omit)(3|5)/))) { if (m[2] === '3') third = null; else fifth = null; continue; }
    if ((m = take(/^maj7/i))) { seventh = 11; continue; }
    return null; // something we can't read
  }
  const out = [0];
  if (third != null) out.push(third);
  if (fifth != null) out.push(fifth);
  if (seventh != null) out.push(seventh);
  for (const a of add) out.push(a);
  return out;
}

export function parseProgression(text) {
  // Split on spaces, commas, semicolons and bar lines; ignore beat slashes, repeat signs,
  // brackets, N.C. and "x2"-style marks; "%" repeats the chord before.
  const tokens = text.replace(/[\[\]{}]/g, ' ').replace(/:?\|\|?:?/g, ' ').split(/[\s,;]+/)
    .filter((t) => t && !/^([-–—.\/:]+|n\.?c\.?|x\d+|\d+x)$/i.test(t));
  const chords = [];
  const errors = [];
  for (const tok of tokens) {
    if (tok === '%' && chords.length) { chords.push({ ...chords[chords.length - 1] }); continue; }
    const c = parseChord(tok.replace(/[.]+$/, ''));
    if (c) chords.push(c);
    else errors.push(tok);
  }
  return { chords, errors };
}

export const TEMPLATES = [
  { name: 'Four-chord pop (I V vi IV)', text: 'C G Am F' },
  { name: 'Canon in D', text: 'D A Bm F#m G D G A' },
  { name: 'Jazz ii–V–I', text: 'Dm9 G7b13 Cmaj9 Cmaj9' },
  { name: 'Minor ii–V–i', text: 'Bm7b5 E7b9 Am9 Am6' },
  { name: 'Andalusian cadence', text: 'Am G F E7b9' },
  { name: 'Modal Dorian vamp', text: 'Dm9 G13 Dm9 G13' },
  { name: 'Ambient float', text: 'Cmaj9 Em9 Fmaj9#11 Am11 Dm9 G13sus4' },
  { name: 'Minor blues', text: 'Am9 Am9 Dm9 Am9 F13 E7alt Am9 E7#9' },
  { name: 'Circle of fifths', text: 'Cmaj7 Fmaj7 Bm7b5 E7b9 Am7 Dm7 G7 Cmaj7' }
];

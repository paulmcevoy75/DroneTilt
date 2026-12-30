// Songs that come with the app: meditative, with a range of chord colours, from
// gentle to dissonant, plus a Scriabin "mystic chord" study and a twelve-tone row.
import { parseProgression } from './chords.js';

const chords = (text) => parseProgression(text).chords;
const notes = (pcs, name) => ({ type: 'notes', pcs: [...pcs], bass: pcs[0], name, ordered: true });

// Scriabin's mystic (Prometheus) chord: root, ♯4, ♭7, 3, 6, 9 — built in fourths.
const NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const mystic = (r) => notes([0, 6, 10, 4, 9, 2].map((i) => (r + i) % 12), `${NAMES[r]} mystic`);

// Alban Berg's row from his Violin Concerto (G B♭ D F♯ A C E G♯ B C♯ E♭ F): all twelve
// notes, built from stacked thirds so it sounds tonal. Ten chords, each four
// neighbouring notes of the row, sliding along it one note at a time.
const ROW = [7, 10, 2, 6, 9, 0, 4, 8, 11, 1, 3, 5];
const rowChords = Array.from({ length: 10 }, (_, i) => notes([0, 1, 2, 3].map((k) => ROW[(i + k) % 12])));

export const STARTER_SONGS = [
  { title: 'Still Water', style: 'Meditative · gentle', steps: chords('Cmaj9 Am11 Fmaj9#11 Em11 Dm9 G13sus4') },
  { title: 'Lantern', style: 'Meditative · warm', steps: chords('Dm11 Bbmaj9#11 Gm9 Ebmaj7#11 A7b9sus4 Dm69') },
  { title: 'Low Cloud', style: 'Meditative · floating', steps: chords('E7sus4 Cmaj7#11 Am(maj9) F#m11b5 Gmaj13 Bsus2') },
  { title: 'Night Ferry', style: 'Meditative · bittersweet', steps: chords('Fmaj7 E7#9 Am11 C13 Bbmaj7#11 A7b13 Dm9 Gsus4') },
  { title: 'Ash and Ember', style: 'Meditative · dissonant', steps: chords('Cm(maj9) Abmaj7#5 F#dim7 G7b9b13 Ebmaj9#11 Dm7b5 G7alt Cm69') },
  { title: 'Mystic Chord (after Scriabin)', style: 'Scriabin harmony', steps: [mystic(0), mystic(9), mystic(6), mystic(3), mystic(2), mystic(8)] },
  { title: 'Tone Row (12 tones in 10 chords)', style: 'Twelve-tone · Berg’s row', steps: rowChords }
];

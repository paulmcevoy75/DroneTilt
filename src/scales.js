// Scale library, organised by family. Steps are semitones above the root.

const S = (id, name, steps, group) => ({ id, name, steps, group });

export const SCALES = [
  S('ionian', 'Major (Ionian)', [0, 2, 4, 5, 7, 9, 11], 'Major modes'),
  S('dorian', 'Dorian', [0, 2, 3, 5, 7, 9, 10], 'Major modes'),
  S('phrygian', 'Phrygian', [0, 1, 3, 5, 7, 8, 10], 'Major modes'),
  S('lydian', 'Lydian', [0, 2, 4, 6, 7, 9, 11], 'Major modes'),
  S('mixolydian', 'Mixolydian', [0, 2, 4, 5, 7, 9, 10], 'Major modes'),
  S('aeolian', 'Natural minor (Aeolian)', [0, 2, 3, 5, 7, 8, 10], 'Major modes'),
  S('locrian', 'Locrian', [0, 1, 3, 5, 6, 8, 10], 'Major modes'),

  S('melmin', 'Melodic minor', [0, 2, 3, 5, 7, 9, 11], 'Melodic minor modes'),
  S('dorb2', 'Dorian ♭2', [0, 1, 3, 5, 7, 9, 10], 'Melodic minor modes'),
  S('lydaug', 'Lydian augmented', [0, 2, 4, 6, 8, 9, 11], 'Melodic minor modes'),
  S('lyddom', 'Lydian dominant', [0, 2, 4, 6, 7, 9, 10], 'Melodic minor modes'),
  S('mixb6', 'Mixolydian ♭6', [0, 2, 4, 5, 7, 8, 10], 'Melodic minor modes'),
  S('locnat2', 'Locrian ♮2', [0, 2, 3, 5, 6, 8, 10], 'Melodic minor modes'),
  S('altered', 'Altered (Super Locrian)', [0, 1, 3, 4, 6, 8, 10], 'Melodic minor modes'),

  S('harmin', 'Harmonic minor', [0, 2, 3, 5, 7, 8, 11], 'Harmonic minor modes'),
  S('locnat6', 'Locrian ♮6', [0, 1, 3, 5, 6, 9, 10], 'Harmonic minor modes'),
  S('ionaug', 'Ionian ♯5', [0, 2, 4, 5, 8, 9, 11], 'Harmonic minor modes'),
  S('dorsharp4', 'Dorian ♯4 (Romanian)', [0, 2, 3, 6, 7, 9, 10], 'Harmonic minor modes'),
  S('phrydom', 'Phrygian dominant', [0, 1, 4, 5, 7, 8, 10], 'Harmonic minor modes'),
  S('lydsharp2', 'Lydian ♯2', [0, 3, 4, 6, 7, 9, 11], 'Harmonic minor modes'),
  S('ultraloc', 'Ultralocrian', [0, 1, 3, 4, 6, 8, 9], 'Harmonic minor modes'),

  S('harmaj', 'Harmonic major', [0, 2, 4, 5, 7, 8, 11], 'Harmonic major modes'),
  S('dorb5', 'Dorian ♭5', [0, 2, 3, 5, 6, 9, 10], 'Harmonic major modes'),
  S('phryb4', 'Phrygian ♭4', [0, 1, 3, 4, 7, 8, 10], 'Harmonic major modes'),
  S('lydb3', 'Lydian ♭3', [0, 2, 3, 6, 7, 9, 11], 'Harmonic major modes'),
  S('mixb2', 'Mixolydian ♭2', [0, 1, 4, 5, 7, 9, 10], 'Harmonic major modes'),
  S('lydaugsharp2', 'Lydian augmented ♯2', [0, 3, 4, 6, 8, 9, 11], 'Harmonic major modes'),
  S('locbb7', 'Locrian ♭♭7', [0, 1, 3, 5, 6, 8, 9], 'Harmonic major modes'),

  S('wholetone', 'Whole tone', [0, 2, 4, 6, 8, 10], 'Symmetric'),
  S('hwdim', 'Half–whole diminished', [0, 1, 3, 4, 6, 7, 9, 10], 'Symmetric'),
  S('whdim', 'Whole–half diminished', [0, 2, 3, 5, 6, 8, 9, 11], 'Symmetric'),
  S('augmented', 'Augmented (hexatonic)', [0, 3, 4, 7, 8, 11], 'Symmetric'),
  S('tritone', 'Tritone', [0, 1, 4, 6, 7, 10], 'Symmetric'),
  S('chromatic', 'Chromatic', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], 'Symmetric'),

  S('majpent', 'Major pentatonic', [0, 2, 4, 7, 9], 'Pentatonic'),
  S('minpent', 'Minor pentatonic', [0, 3, 5, 7, 10], 'Pentatonic'),
  S('suspent', 'Suspended (Egyptian)', [0, 2, 5, 7, 10], 'Pentatonic'),
  S('mangong', 'Man gong (blues major)', [0, 3, 5, 8, 10], 'Pentatonic'),
  S('ritusen', 'Ritusen', [0, 2, 5, 7, 9], 'Pentatonic'),
  S('dompent', 'Dominant pentatonic', [0, 2, 4, 7, 10], 'Pentatonic'),
  S('min6pent', 'Minor 6 pentatonic', [0, 3, 5, 7, 9], 'Pentatonic'),
  S('majb6pent', 'Major ♭6 pentatonic', [0, 2, 4, 7, 8], 'Pentatonic'),
  S('insen', 'In-sen (Japanese)', [0, 1, 5, 7, 10], 'Pentatonic'),
  S('hirajoshi', 'Hirajōshi', [0, 2, 3, 7, 8], 'Pentatonic'),
  S('iwato', 'Iwato', [0, 1, 5, 6, 10], 'Pentatonic'),
  S('kumoi', 'Kumoi', [0, 2, 3, 7, 9], 'Pentatonic'),
  S('pelog', 'Pelog (approx.)', [0, 1, 3, 7, 8], 'Pentatonic'),
  S('ryukyu', 'Ryukyu (Okinawan)', [0, 4, 5, 7, 11], 'Pentatonic'),

  S('minblues', 'Minor blues', [0, 3, 5, 6, 7, 10], 'Blues & bebop'),
  S('majblues', 'Major blues', [0, 2, 3, 4, 7, 9], 'Blues & bebop'),
  S('bebopdom', 'Bebop dominant', [0, 2, 4, 5, 7, 9, 10, 11], 'Blues & bebop'),
  S('bebopmaj', 'Bebop major', [0, 2, 4, 5, 7, 8, 9, 11], 'Blues & bebop'),
  S('bebopdor', 'Bebop dorian', [0, 2, 3, 4, 5, 7, 9, 10], 'Blues & bebop'),
  S('bebopmelmin', 'Bebop melodic minor', [0, 2, 3, 5, 7, 8, 9, 11], 'Blues & bebop'),

  S('dblharm', 'Double harmonic (Byzantine)', [0, 1, 4, 5, 7, 8, 11], 'World & exotic'),
  S('hungmin', 'Hungarian minor', [0, 2, 3, 6, 7, 8, 11], 'World & exotic'),
  S('hungmaj', 'Hungarian major', [0, 3, 4, 6, 7, 9, 10], 'World & exotic'),
  S('neapmaj', 'Neapolitan major', [0, 1, 3, 5, 7, 9, 11], 'World & exotic'),
  S('neapmin', 'Neapolitan minor', [0, 1, 3, 5, 7, 8, 11], 'World & exotic'),
  S('persian', 'Persian', [0, 1, 4, 5, 6, 8, 11], 'World & exotic'),
  S('enigmatic', 'Enigmatic', [0, 1, 4, 6, 8, 10, 11], 'World & exotic'),
  S('prometheus', 'Prometheus', [0, 2, 4, 6, 9, 10], 'World & exotic'),
  S('spanish8', 'Spanish 8-tone', [0, 1, 3, 4, 5, 6, 8, 10], 'World & exotic'),
  S('ahavaraba', 'Freygish (Ahava Raba)', [0, 1, 4, 5, 7, 8, 10], 'World & exotic')
];

export const SCALE_GROUPS = [
  'Major modes', 'Melodic minor modes', 'Harmonic minor modes', 'Harmonic major modes',
  'Symmetric', 'Pentatonic', 'Blues & bebop', 'World & exotic'
];

const BY_ID = Object.fromEntries(SCALES.map((s) => [s.id, s]));
export const scaleById = (id) => BY_ID[id] || BY_ID.ionian;

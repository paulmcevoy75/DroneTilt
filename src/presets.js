// Sound presets. Most are sustained synth voices; a few are struck or plucked.

const BASE = [
  {
    id: 'aurora',
    name: 'Aurora Pad',
    desc: 'Warm, wide analog pad that slowly opens and closes',
    hue: '#e0a458',
    layers: [
      { wave: 'sawtooth', ratio: 1, detune: -9, gain: 0.32 },
      { wave: 'sawtooth', ratio: 1, detune: 9, gain: 0.32 },
      { wave: 'triangle', ratio: 0.5, detune: 0, gain: 0.35 }
    ],
    filter: { type: 'lowpass', freq: 1100, q: 1.1, lfoRate: 0.05, lfoDepth: 520 },
    vibrato: { rate: 0.22, depth: 4 },
    tremolo: { rate: 0.12, depth: 0.08 },
    drift: 7,
    brightDrift: 0.3,
    attack: 2.5,
    gain: 0.62,
    bassGain: 0.95
  },
  {
    id: 'glass',
    name: 'Glass Organ',
    desc: 'Pure, bell-clear tones with a gentle shimmer',
    hue: '#9fd3d6',
    layers: [
      { wave: [0, 1, 0.42, 0.22, 0.12, 0.07, 0, 0.04], ratio: 1, detune: -3, gain: 0.5 },
      { wave: 'sine', ratio: 1, detune: 3.5, gain: 0.32 },
      { wave: 'sine', ratio: 2, detune: 5, gain: 0.14 }
    ],
    filter: { type: 'lowpass', freq: 5200, q: 0.5, lfoRate: 0.03, lfoDepth: 1400 },
    vibrato: { rate: 0.3, depth: 2 },
    tremolo: { rate: 4.6, depth: 0.05 },
    drift: 3,
    brightDrift: 0.2,
    attack: 1.4,
    gain: 0.44,
    bassGain: 1
  },
  {
    id: 'choir',
    name: 'Choir',
    desc: 'Breathy voices that drift between vowels',
    hue: '#d9a7c7',
    layers: [
      { wave: 'sawtooth', ratio: 1, detune: -6, gain: 0.45 },
      { wave: 'sawtooth', ratio: 1, detune: 7, gain: 0.45 },
      { wave: 'sawtooth', ratio: 2, detune: 0, gain: 0.1 }
    ],
    // Formant bands [frequency, Q, gain] for "ah", "oh", "oo", "eh".
    vowels: [
      [[730, 9, 3.2], [1090, 11, 1.6], [2440, 14, 0.8]],
      [[570, 9, 3.2], [840, 11, 1.6], [2410, 14, 0.7]],
      [[440, 9, 3.2], [1020, 11, 1.2], [2240, 14, 0.6]],
      [[530, 9, 3.2], [1840, 11, 1.4], [2480, 14, 0.8]]
    ],
    vibrato: { rate: 4.9, depth: 9 },
    tremolo: { rate: 0.18, depth: 0.1 },
    drift: 8,
    brightDrift: 0,
    attack: 2.2,
    gain: 0.9,
    bassGain: 0.8
  },
  {
    id: 'strings',
    name: 'Slow Strings',
    desc: 'A string section bowing very long notes',
    hue: '#c8794a',
    layers: [
      { wave: 'sawtooth', ratio: 1, detune: -12, gain: 0.3 },
      { wave: 'sawtooth', ratio: 1, detune: 0, gain: 0.3 },
      { wave: 'sawtooth', ratio: 1, detune: 11, gain: 0.3 }
    ],
    filter: { type: 'lowpass', freq: 2300, q: 0.8, lfoRate: 0.07, lfoDepth: 650 },
    vibrato: { rate: 5.3, depth: 6 },
    tremolo: { rate: 0.09, depth: 0.12 },
    drift: 5,
    brightDrift: 0.25,
    attack: 3,
    gain: 0.62,
    bassGain: 0.9
  },
  {
    id: 'reed',
    name: 'Harmonium',
    desc: 'Reedy, hollow drone with a breathing bellows',
    hue: '#b9b06a',
    layers: [
      { wave: [0, 1, 0.05, 0.5, 0.04, 0.33, 0.03, 0.22, 0, 0.14, 0, 0.1], ratio: 1, detune: -2, gain: 0.55 },
      { wave: 'sawtooth', ratio: 1, detune: 4, gain: 0.18 },
      { wave: 'square', ratio: 0.5, detune: 0, gain: 0.12 }
    ],
    filter: { type: 'lowpass', freq: 1900, q: 2, lfoRate: 0.06, lfoDepth: 400 },
    vibrato: { rate: 0.4, depth: 1.5 },
    tremolo: { rate: 0.35, depth: 0.14 },
    drift: 4,
    brightDrift: 0.2,
    attack: 0.9,
    gain: 0.45,
    bassGain: 1
  },
  {
    id: 'tanpura',
    name: 'Tanpura Shimmer',
    desc: 'Buzzing, singing overtones that sweep up and down',
    hue: '#e6c068',
    layers: [
      { wave: 'sawtooth', ratio: 1, detune: 0, gain: 0.5 },
      { wave: 'sawtooth', ratio: 1, detune: 2.5, gain: 0.5 }
    ],
    filter: { type: 'bandpass', freq: 1600, q: 3.5, lfoRate: 0.11, lfoDepth: 1150 },
    vibrato: { rate: 0.15, depth: 2 },
    tremolo: { rate: 0.25, depth: 0.1 },
    drift: 4,
    brightDrift: 0.35,
    attack: 1.6,
    gain: 2.3,
    bassGain: 0.75
  },
  {
    id: 'bowls',
    name: 'Singing Bowls',
    desc: 'Soft sine tones with slow, beating overtones',
    hue: '#8fb39a',
    layers: [
      { wave: 'sine', ratio: 1, detune: 0, gain: 0.55 },
      { wave: 'sine', ratio: 1, detune: 7, gain: 0.3 },
      { wave: 'sine', ratio: 2.76, detune: 0, gain: 0.08 },
      { wave: 'sine', ratio: 5.4, detune: 0, gain: 0.025 }
    ],
    filter: { type: 'lowpass', freq: 7000, q: 0.5, lfoRate: 0.02, lfoDepth: 500 },
    vibrato: { rate: 0.45, depth: 3 },
    tremolo: { rate: 0.8, depth: 0.16 },
    drift: 6,
    brightDrift: 0.1,
    attack: 2,
    gain: 0.41,
    bassGain: 1
  },
  {
    id: 'dusk',
    name: 'Dusk Synth',
    desc: 'Dark, resonant and slowly wobbling',
    hue: '#8c88d1',
    layers: [
      { wave: 'square', ratio: 1, detune: -6, gain: 0.25 },
      { wave: 'sawtooth', ratio: 1, detune: 6, gain: 0.3 },
      { wave: 'sine', ratio: 0.5, detune: 0, gain: 0.4 }
    ],
    filter: { type: 'lowpass', freq: 750, q: 6, lfoRate: 0.09, lfoDepth: 420 },
    vibrato: { rate: 0.17, depth: 5 },
    tremolo: { rate: 0.07, depth: 0.1 },
    drift: 9,
    brightDrift: 0.4,
    attack: 2.6,
    gain: 0.34,
    bassGain: 0.9
  },
  // ---- Dark & organic: rusty, breathy, worn ----
  {
    id: 'pumporgan',
    name: 'Rusty Pump Organ',
    desc: 'Wheezing, out-of-tune parlour organ with leaky bellows',
    hue: '#9a6b45',
    layers: [
      { wave: [0, 1, 0.08, 0.55, 0.06, 0.35, 0.05, 0.22, 0.03, 0.15], ratio: 1, detune: -14, gain: 0.45 },
      { wave: [0, 1, 0.08, 0.55, 0.06, 0.35, 0.05, 0.22, 0.03, 0.15], ratio: 1, detune: 12, gain: 0.38 },
      { wave: 'square', ratio: 0.5, detune: 6, gain: 0.08 }
    ],
    filter: { type: 'lowpass', freq: 1250, q: 1.4, lfoRate: 0.05, lfoDepth: 300 },
    vibrato: { rate: 0.35, depth: 3 },
    wow: { rate: 0.21, depth: 7 },
    tremolo: { rate: 0.26, depth: 0.2 },
    noise: { gain: 0.9, ratio: 3, q: 1.3 },
    drift: 11,
    brightDrift: 0.25,
    attack: 1.2,
    gain: 0.45,
    bassGain: 0.9
  },
  {
    id: 'saw',
    name: 'Bowed Saw',
    desc: 'Eerie singing saw that wanders and bends',
    hue: '#b7bcc4',
    layers: [
      { wave: 'sine', ratio: 1, detune: 0, gain: 0.7 },
      { wave: [0, 1, 0, 0.18, 0, 0.06], ratio: 1, detune: 5, gain: 0.25 }
    ],
    filter: { type: 'lowpass', freq: 3600, q: 0.5, lfoRate: 0.04, lfoDepth: 600 },
    vibrato: { rate: 5.6, depth: 20 },
    wow: { rate: 0.13, depth: 18 },
    tremolo: { rate: 0.37, depth: 0.16 },
    noise: { gain: 0.35, ratio: 2, q: 2.5 },
    drift: 9,
    brightDrift: 0.15,
    attack: 2.6,
    gain: 0.42,
    bassGain: 1
  },
  {
    id: 'junkyard',
    name: 'Junkyard Metal',
    desc: 'Bowed brake drums and ringing scrap metal',
    hue: '#7d6a58',
    layers: [
      { wave: 'sine', ratio: 1, detune: 0, gain: 0.35 },
      { wave: 'sine', ratio: 2.32, detune: 0, gain: 0.16 },
      { wave: 'sine', ratio: 4.25, detune: 0, gain: 0.08 },
      { wave: 'triangle', ratio: 0.5, detune: 4, gain: 0.25 }
    ],
    filter: { type: 'lowpass', freq: 2800, q: 1, lfoRate: 0.07, lfoDepth: 900 },
    vibrato: { rate: 0.2, depth: 3 },
    wow: { rate: 0.09, depth: 6 },
    tremolo: { rate: 2.9, depth: 0.12 },
    noise: { gain: 3.2, ratio: 1, q: 28 },
    drift: 13,
    brightDrift: 0.35,
    attack: 3,
    gain: 0.5,
    bassGain: 0.8
  },
  {
    id: 'tape',
    name: 'Worn Tape Strings',
    desc: 'Old tape-replay strings: warbling, dusty, crackling',
    hue: '#a88c63',
    layers: [
      { wave: 'sawtooth', ratio: 1, detune: -7, gain: 0.32 },
      { wave: 'sawtooth', ratio: 1, detune: 7, gain: 0.32 },
      { wave: 'triangle', ratio: 0.5, detune: 0, gain: 0.3 }
    ],
    filter: { type: 'lowpass', freq: 1500, q: 0.7, lfoRate: 0.04, lfoDepth: 380 },
    vibrato: { rate: 6.8, depth: 3 },
    wow: { rate: 0.5, depth: 11 },
    tremolo: { rate: 0.11, depth: 0.1 },
    drift: 4,
    brightDrift: 0.2,
    attack: 2.4,
    gain: 0.55,
    bassGain: 0.9
  },
  {
    id: 'graveyard',
    name: 'Graveyard Choir',
    desc: 'Low, hollow voices singing "oo" in a cold church',
    hue: '#6f7f86',
    layers: [
      { wave: 'sawtooth', ratio: 1, detune: -12, gain: 0.45 },
      { wave: 'sawtooth', ratio: 1, detune: 11, gain: 0.45 }
    ],
    vowels: [
      [[330, 9, 3.4], [760, 11, 1.1], [2200, 14, 0.4]],
      [[420, 9, 3.4], [820, 11, 1.2], [2300, 14, 0.4]],
      [[370, 9, 3.4], [700, 11, 1.0], [2250, 14, 0.35]]
    ],
    vibrato: { rate: 4.2, depth: 11 },
    wow: { rate: 0.12, depth: 5 },
    tremolo: { rate: 0.15, depth: 0.12 },
    noise: { gain: 0.6, ratio: 4, q: 1 },
    drift: 10,
    brightDrift: 0,
    attack: 2.8,
    gain: 0.5,
    bassGain: 0.75
  }
];

// ---- New sounds ----
const MORE = [
  {
    id: 'piano',
    name: 'Clavinet in the sky',
    desc: 'A plain acoustic piano, struck once per chord, ringing into a big room',
    hue: '#e8e1d3',
    kind: 'piano',
    piano: { bright: 0.4, felt: 0, decay: 1.25 },
    wetBoost: 0.9,
    // A long, dreamy reverb whose tails keep sustaining under the next chords.
    longVerb: { rt60: 26, mix: 0.7, tone: 2000 },
    bloom: true, // soft, random re-strikes keep the chord glowing between changes
    gain: 0.85,
    bassGain: 0.9
  },
  {
    id: 'feltpiano',
    name: 'Felt Piano Tremolo',
    desc: 'Soft, muffled upright notes gently repeated, close and intimate',
    hue: '#c9b79c',
    kind: 'felt',
    piano: { bright: 0.35, felt: 1, decay: 0.7 },
    tremolo: { rate: 5.2, depth: 0.35 },
    wetBoost: 0.55,
    gain: 1.4,
    bassGain: 0.8
  },
  {
    id: 'flamenco',
    name: 'Flamenco Tremolo',
    desc: 'Nylon-string guitar: thumb melody under a rippling four-finger tremolo',
    hue: '#d08a4a',
    kind: 'flamenco',
    tempo: 76,
    wetBoost: 0.35,
    gain: 0.87,
    bassGain: 1
  },
  {
    id: 'hammond',
    name: 'Hammond Organ',
    desc: 'Tonewheel organ with drawbars out and a spinning Leslie speaker',
    hue: '#a3473a',
    layers: [
      { wave: 'sine', ratio: 0.5, detune: 0, gain: 0.28 },
      { wave: 'sine', ratio: 1, detune: 0, gain: 0.32 },
      { wave: 'sine', ratio: 1.5, detune: 2, gain: 0.24 },
      { wave: 'sine', ratio: 2, detune: 0, gain: 0.16 },
      { wave: 'sine', ratio: 3, detune: 1, gain: 0.07 }
    ],
    filter: { type: 'lowpass', freq: 6000, q: 0.5, lfoRate: 0.02, lfoDepth: 200 },
    vibrato: { rate: 6.6, depth: 7 },
    tremolo: { rate: 6.6, depth: 0.16 },
    leslie: { rate: 6.6, pan: 0.5 },
    drive: 0.35,
    drift: 1,
    brightDrift: 0.05,
    attack: 0.08,
    gain: 0.22,
    bassGain: 0.9
  },
  {
    id: 'pipes',
    name: 'Highland Pipes',
    desc: 'Bright chanter over droning reeds, with quick grace-note flicks',
    hue: '#4f7d5b',
    layers: [
      { wave: 'sawtooth', ratio: 1, detune: 0, gain: 0.5 },
      { wave: 'square', ratio: 1, detune: 4, gain: 0.3 },
      { wave: 'sawtooth', ratio: 0.5, detune: -3, gain: 0.25 }
    ],
    vowels: [[[700, 3, 1.4], [1250, 5, 2.2], [2600, 6, 1.6]]],
    vibrato: { rate: 0.2, depth: 1 },
    tremolo: { rate: 0.1, depth: 0.03 },
    ornament: { chance: 0.18, cents: 1000, dur: 0.045 },
    drive: 0.25,
    drift: 2,
    brightDrift: 0,
    attack: 0.5,
    gain: 0.28,
    bassGain: 1.3
  },
  {
    id: 'clarinet',
    name: 'Bass Clarinet',
    desc: 'Dark, woody low reed with breath and a hollow chalumeau tone',
    hue: '#5b4a6e',
    upperShift: -12,
    layers: [
      { wave: [0, 1, 0.22, 0.78, 0.14, 0.48, 0.1, 0.34, 0.07, 0.2, 0.05, 0.12, 0.03, 0.07], ratio: 1, detune: -2, gain: 0.6 },
      { wave: [0, 1, 0.22, 0.78, 0.14, 0.48, 0.1, 0.34, 0.07, 0.2, 0.05, 0.12, 0.03, 0.07], ratio: 1, detune: 3, gain: 0.25 }
    ],
    filter: { type: 'lowpass', freq: 1500, q: 1.2, lfoRate: 0.05, lfoDepth: 200 },
    vibrato: { rate: 4.8, depth: 1.5 },
    tremolo: { rate: 0.17, depth: 0.07 },
    noise: [{ gain: 0.5, ratio: 3, q: 1.2 }],
    drift: 3,
    brightDrift: 0.15,
    attack: 0.7,
    gain: 0.5,
    bassGain: 0.9
  },
  {
    id: 'balkan',
    name: 'Balkan Voices',
    desc: 'Bright, open-throated women’s choir with sharp ornaments and beating seconds',
    hue: '#c2475e',
    upperShift: 12,
    spread: 9,
    layers: [
      { wave: 'sawtooth', ratio: 1, detune: -5, gain: 0.5 },
      { wave: 'sawtooth', ratio: 1, detune: 6, gain: 0.5 }
    ],
    vowels: [
      [[680, 8, 3], [1750, 10, 1.9], [2950, 12, 1.7]],
      [[620, 8, 3], [1650, 10, 1.8], [3050, 12, 1.6]],
      [[560, 8, 3], [1900, 10, 1.9], [2800, 12, 1.5]]
    ],
    vibrato: { rate: 5.6, depth: 3 },
    tremolo: { rate: 0.2, depth: 0.06 },
    ornament: { chance: 0.14, cents: 200, dur: 0.09 },
    noise: [{ gain: 0.25, ratio: 5, q: 1 }],
    drift: 5,
    brightDrift: 0,
    attack: 1.2,
    gain: 0.5,
    bassGain: 0.6
  },
  {
    id: 'village',
    name: 'Singing Village',
    desc: 'A village of women singing together, a little out of tune, a little out of time',
    hue: '#d79a7e',
    upperShift: 12,
    spread: 26,
    layers: [
      { wave: 'sawtooth', ratio: 1, detune: -11, gain: 0.4 },
      { wave: 'sawtooth', ratio: 1, detune: 0, gain: 0.35 },
      { wave: 'sawtooth', ratio: 1, detune: 13, gain: 0.4 }
    ],
    vowels: [
      [[800, 8, 3], [1150, 10, 1.4], [2900, 14, 0.6]],
      [[480, 8, 3], [900, 10, 1.2], [2800, 14, 0.5]],
      [[620, 8, 3], [1700, 10, 1.3], [2700, 14, 0.6]]
    ],
    vibrato: { rate: 5, depth: 15 },
    wow: { rate: 0.15, depth: 8 },
    tremolo: { rate: 0.23, depth: 0.12 },
    noise: [{ gain: 0.3, ratio: 4, q: 1 }],
    drift: 16,
    brightDrift: 0,
    attack: 2.4,
    gain: 0.56,
    bassGain: 0.55
  },
  {
    id: 'earth',
    name: 'Singing Earth',
    desc: 'Deep overtone singing from the ground, with crickets in the grass',
    hue: '#6b8a4e',
    upperShift: -12,
    layers: [
      { wave: 'sawtooth', ratio: 1, detune: -4, gain: 0.5 },
      { wave: 'sawtooth', ratio: 1, detune: 5, gain: 0.5 }
    ],
    vowels: [
      [[320, 7, 3], [900, 22, 4], [2400, 14, 0.3]],
      [[340, 7, 3], [1300, 22, 4], [2400, 14, 0.3]],
      [[300, 7, 3], [1700, 22, 4], [2400, 14, 0.3]],
      [[330, 7, 3], [2100, 22, 3.5], [2600, 14, 0.3]]
    ],
    vibrato: { rate: 0.3, depth: 2 },
    tremolo: { rate: 0.09, depth: 0.12 },
    extra: { crickets: 0.22 },
    drift: 4,
    brightDrift: 0,
    attack: 3.5,
    gain: 0.6,
    bassGain: 1
  },
  {
    id: 'wind',
    name: 'Musical Wind',
    darkEvents: true, // now and then: distant rumbles, low moans, creaks
    desc: 'Wind singing the chord: breathy whistling tones that gust and die away',
    hue: '#9fb8c8',
    layers: [
      // Flute-like tone (mostly sine with a little breathiness) carries the chord.
      { wave: [0, 1, 0.12, 0.05, 0.02], ratio: 1, detune: -4, gain: 0.45 },
      { wave: 'sine', ratio: 1, detune: 5, gain: 0.3 },
      { wave: 'sine', ratio: 2, detune: 0, gain: 0.1 }
    ],
    noise: [
      { gain: 9, ratio: 1, q: 45 },
      { gain: 3, ratio: 2, q: 30 },
      { gain: 0.8, ratio: 3, q: 3 }
    ],
    filter: { type: 'lowpass', freq: 5000, q: 0.5, lfoRate: 0.06, lfoDepth: 1500 },
    vibrato: { rate: 0.5, depth: 7 },
    wow: { rate: 0.1, depth: 10 },
    tremolo: { rate: 0.11, depth: 0.32 },
    drift: 6,
    brightDrift: 0.2,
    attack: 3,
    gain: 0.6,
    bassGain: 0.8
  },
  {
    id: 'storm',
    name: 'Sea Storm',
    desc: 'Surf and wind roaring in the key of the chord over a deep, warm swell',
    hue: '#3e5a6e',
    layers: [
      // A warm, dark pad underneath so the chord is clearly heard through the storm.
      { wave: 'sawtooth', ratio: 1, detune: -7, gain: 0.3 },
      { wave: 'sawtooth', ratio: 1, detune: 8, gain: 0.3 },
      { wave: 'triangle', ratio: 0.5, detune: 0, gain: 0.35 },
      { wave: 'sine', ratio: 2, detune: 3, gain: 0.08 }
    ],
    noise: [
      { gain: 2, ratio: 1, q: 9 },
      { gain: 0.8, ratio: 2, q: 7 },
      { gain: 0.35, ratio: 4, q: 4 }
    ],
    filter: { type: 'lowpass', freq: 1500, q: 0.9, lfoRate: 0.05, lfoDepth: 700 },
    vibrato: { rate: 0.3, depth: 4 },
    tremolo: { rate: 0.075, depth: 0.3 },
    extra: { waves: 0.22 },
    drift: 6,
    brightDrift: 0.3,
    attack: 3,
    gain: 0.6,
    bassGain: 1
  },
  {
    id: 'spacey',
    name: 'Spacey Synth',
    desc: 'Huge, slow, shimmering synth floating in a cavernous echo',
    hue: '#7aa6e8',
    layers: [
      { wave: 'sawtooth', ratio: 1, detune: -10, gain: 0.3 },
      { wave: 'sawtooth', ratio: 1, detune: 10, gain: 0.3 },
      { wave: 'sine', ratio: 2, detune: 3, gain: 0.18 },
      { wave: 'sine', ratio: 4, detune: -4, gain: 0.05 }
    ],
    filter: { type: 'lowpass', freq: 1700, q: 3, lfoRate: 0.03, lfoDepth: 1200 },
    vibrato: { rate: 0.12, depth: 6 },
    wow: { rate: 0.07, depth: 7 },
    tremolo: { rate: 0.08, depth: 0.1 },
    wetBoost: 1,
    drift: 6,
    brightDrift: 0.4,
    attack: 3.5,
    gain: 0.45,
    bassGain: 0.85
  }
];

// ---- Bass: only the bass note of each chord ----
const BASS = [
  {
    id: 'upright',
    name: 'Bowed Upright Bass',
    desc: 'Arco double bass: woody, rosiny, with a slow singing vibrato',
    hue: '#8b5a3c',
    bassOnly: true,
    bassRange: [33, 48],
    layers: [
      { wave: 'sawtooth', ratio: 1, detune: -3, gain: 0.5 },
      { wave: [0, 1, 0.5, 0.42, 0.2, 0.22, 0.08, 0.1], ratio: 1, detune: 4, gain: 0.4 }
    ],
    vowels: [
      // Body resonances of the instrument.
      [[105, 2, 2.2], [260, 2.5, 1.6], [700, 3, 0.6]],
      [[115, 2, 2.2], [240, 2.5, 1.7], [820, 3, 0.5]]
    ],
    noise: [{ gain: 0.9, ratio: 4, q: 2.5 }],
    vibrato: { rate: 4.6, depth: 7 },
    tremolo: { rate: 0.28, depth: 0.14 },
    drift: 4,
    brightDrift: 0,
    attack: 1.4,
    gain: 0.58,
    bassGain: 1
  },
  {
    id: 'didge',
    name: 'Didgeridoo',
    desc: 'Buzzing wooden drone, the mouth shaping slow vowels, with breath',
    hue: '#a0623a',
    bassOnly: true,
    bassRange: [34, 46],
    layers: [
      { wave: [0, 1, 0.9, 0.75, 0.62, 0.5, 0.42, 0.34, 0.28, 0.22, 0.18, 0.14, 0.11, 0.09], ratio: 1, detune: 0, gain: 0.6 },
      { wave: 'sawtooth', ratio: 1, detune: 3, gain: 0.25 }
    ],
    vowels: [
      [[220, 5, 2.6], [800, 9, 2.2], [1700, 10, 0.9]],
      [[260, 5, 2.4], [1200, 9, 2.4], [2200, 10, 1]],
      [[200, 5, 2.6], [550, 9, 2.0], [1500, 10, 0.8]],
      [[240, 5, 2.4], [1500, 9, 2.5], [2600, 10, 1.1]]
    ],
    noise: [{ gain: 0.6, ratio: 6, q: 1.5 }],
    vibrato: { rate: 0.3, depth: 3 },
    tremolo: { rate: 2.2, depth: 0.18 },
    drift: 3,
    brightDrift: 0,
    attack: 0.8,
    gain: 1.05,
    bassGain: 1
  },
  {
    id: 'analog',
    name: 'Analog Bass',
    desc: 'Fat, warm analog synth bass with a sub oscillator and a slowly opening filter',
    hue: '#6a5acd',
    bassOnly: true,
    bassRange: [33, 45],
    layers: [
      { wave: 'sawtooth', ratio: 1, detune: -6, gain: 0.45 },
      { wave: 'square', ratio: 1, detune: 6, gain: 0.35 },
      { wave: 'square', ratio: 0.5, detune: 0, gain: 0.3 }
    ],
    filter: { type: 'lowpass', freq: 650, q: 4, lfoRate: 0.05, lfoDepth: 300 },
    vibrato: { rate: 0.12, depth: 3 },
    tremolo: { rate: 0.1, depth: 0 },
    drive: 0.3,
    drift: 4,
    brightDrift: 0.25,
    attack: 0.6,
    gain: 0.2,
    bassGain: 1
  },
  {
    id: 'acid',
    name: 'Acid Drone Bass',
    desc: 'Squelchy resonant synth bass, the filter swooping slowly up and down',
    hue: '#c6d63a',
    bassOnly: true,
    bassRange: [36, 48],
    layers: [
      { wave: 'sawtooth', ratio: 1, detune: 0, gain: 0.7 },
      { wave: 'square', ratio: 1, detune: 9, gain: 0.2 }
    ],
    filter: { type: 'lowpass', freq: 900, q: 13, lfoRate: 0.13, lfoDepth: 700 },
    vibrato: { rate: 0.2, depth: 2 },
    tremolo: { rate: 0.1, depth: 0 },
    drive: 0.55,
    drift: 3,
    brightDrift: 0.5,
    attack: 0.3,
    gain: 0.15,
    bassGain: 1
  }
];

const GROUP_OF = {
  aurora: 'Synths', dusk: 'Synths', spacey: 'Synths', glass: 'Keys & organs',
  piano: 'Keys & organs', feltpiano: 'Keys & organs', hammond: 'Keys & organs', reed: 'Keys & organs', pumporgan: 'Keys & organs',
  strings: 'Strings & winds', tape: 'Crazy', flamenco: 'Strings & winds', tanpura: 'Strings & winds',
  clarinet: 'Strings & winds', pipes: 'Strings & winds',
  choir: 'Voices', graveyard: 'Voices', balkan: 'Voices', village: 'Voices',
  bowls: 'Organic', saw: 'Crazy', earth: 'Organic', wind: 'Organic', storm: 'Organic',
  junkyard: 'Crazy'
};
export const GROUPS = ['Synths', 'Keys & organs', 'Strings & winds', 'Voices', 'Organic', 'Bass', 'Crazy'];

const ALL = [...BASE, ...MORE, ...BASS.map((p) => ({ ...p, group: 'Bass' }))].map((p) => ({ ...p, group: p.group || GROUP_OF[p.id] || 'Crazy' }));
// Ordered by group, keeping each group's own order.
export const PRESETS = GROUPS.flatMap((g) => ALL.filter((p) => p.group === g));
export const presetById = (id) => PRESETS.find((p) => p.id === id) || PRESETS[0];

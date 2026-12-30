// Background ambiences that play over the drone on their own volume control.
// Everything is generated on the phone except the numbers-station voice,
// which is a tiny recording of the digits zero–nine.
import { makeCrickets, makeWaves, rand } from './synth.js';

export const AMBIENCES = [
  { id: 'off', name: 'None' },
  { id: 'rotate', name: 'Rotating fade (cycles through your ★ favorites)' },
  { id: 'drift', name: 'Drifting Journey (slow fade through all atmospheres)' },
  { id: 'campfire', name: 'Campfire' },
  { id: 'stream', name: 'Flowing stream' },
  { id: 'rain', name: 'Rain' },
  { id: 'storm', name: 'Thunderstorm' },
  { id: 'ocean', name: 'Ocean waves' },
  { id: 'wind', name: 'Wind' },
  { id: 'night', name: 'Night crickets' },
  { id: 'vinyl', name: 'Vinyl crackle' },
  { id: 'numbers', name: 'Numbers station' },
  { id: 'poesie', name: 'Poésie (French poetry)' },
  { id: 'stikhi', name: 'Стихи (Russian poetry, Pushkin)' },
  { id: 'white', name: 'White noise' },
  { id: 'pink', name: 'Pink noise' },
  { id: 'brown', name: 'Brown noise' }
];

// First paragraph of Moby-Dick (Herman Melville, 1851 — public domain).
const MOBY = `Call me Ishmael. Some years ago—never mind how long precisely—having little or no money in my purse, and nothing particular to interest me on shore, I thought I would sail about a little and see the watery part of the world. It is a way I have of driving off the spleen and regulating the circulation. Whenever I find myself growing grim about the mouth; whenever it is a damp, drizzly November in my soul; whenever I find myself involuntarily pausing before coffin warehouses, and bringing up the rear of every funeral I meet; and especially whenever my hypos get such an upper hand of me, that it requires a strong moral principle to prevent me from deliberately stepping into the street, and methodically knocking people's hats off—then, I account it high time to get to sea as soon as I can. This is my substitute for pistol and ball. With a philosophical flourish Cato throws himself upon his sword; I quietly take to the ship. There is nothing surprising in this. If they but knew it, almost all men in their degree, some time or other, cherish very nearly the same feelings towards the ocean with me.`;

// Letters become two-digit numbers (A=01 … Z=26), read in groups of five.
function mobyDigits() {
  const digits = [];
  for (const ch of MOBY.toUpperCase()) {
    const c = ch.charCodeAt(0) - 64;
    if (c >= 1 && c <= 26) digits.push(...String(c).padStart(2, '0').split('').map(Number));
  }
  return digits;
}

// Where each word sits in /sounds/numbers.mp3, for each of five speakers made from
// one recording (the original man, two women, a deeper man, a younger voice).
const VOICES = {"man":{"alpha":[0.0,0.7088],"bravo":[0.8088,0.7388],"charlie":[1.6476,0.659],"delta":[2.4066,0.659],"echo":[3.1656,0.629],"foxtrot":[3.8946,0.8485],"golf":[4.8431,0.4893],"hotel":[5.4324,0.7887],"india":[6.3211,0.6889],"juliet":[7.11,0.649],"kilo":[7.859,0.7088],"lima":[8.6678,0.6889],"mike":[9.4567,0.5791],"november":[10.1358,0.8785],"oscar":[11.1143,0.7388],"papa":[11.9531,0.5791],"quebec":[12.6322,0.4993],"romeo":[13.2315,0.8286],"sierra":[14.1601,0.7587],"tango":[15.0188,0.7488],"uniform":[15.8676,0.8385],"victor":[16.8061,0.629],"whiskey":[17.5351,0.7188],"xray":[18.3539,0.7787],"yankee":[19.2326,0.4993],"zulu":[19.8319,0.7986],"1":[20.7305,0.619],"2":[21.4495,0.5991],"3":[22.1486,0.5991],"4":[22.8477,0.5392],"5":[23.4869,0.3796],"6":[23.9665,0.5891],"7":[24.6556,0.5891],"8":[25.3448,0.4195],"9":[25.8643,0.7887],"0":[26.7529,0.7986],"attention":[27.6515,0.7088]},"woman":{"alpha":[28.4604,0.71],"bravo":[29.2703,0.74],"charlie":[30.1103,0.66],"delta":[30.8703,0.66],"echo":[31.6303,0.63],"foxtrot":[32.3603,0.85],"golf":[33.3103,0.49],"hotel":[33.9003,0.79],"india":[34.7902,0.69],"juliet":[35.5802,0.65],"kilo":[36.3302,0.71],"lima":[37.1402,0.69],"mike":[37.9302,0.58],"november":[38.6102,0.88],"oscar":[39.5902,0.74],"papa":[40.4302,0.58],"quebec":[41.1102,0.5],"romeo":[41.7102,0.83],"sierra":[42.6401,0.76],"tango":[43.5001,0.75],"uniform":[44.3501,0.84],"victor":[45.2901,0.63],"whiskey":[46.0201,0.72],"xray":[46.8401,0.78],"yankee":[47.7201,0.5],"zulu":[48.3201,0.8],"1":[49.2201,0.62],"2":[49.9401,0.6],"3":[50.6401,0.6],"4":[51.3401,0.54],"5":[51.9801,0.38],"6":[52.4601,0.59],"7":[53.1501,0.59],"8":[53.84,0.42],"9":[54.36,0.79],"0":[55.25,0.8],"attention":[56.15,0.71]},"woman2":{"alpha":[56.96,0.71],"bravo":[57.77,0.74],"charlie":[58.61,0.66],"delta":[59.37,0.66],"echo":[60.13,0.63],"foxtrot":[60.86,0.85],"golf":[61.8099,0.49],"hotel":[62.3999,0.79],"india":[63.2899,0.69],"juliet":[64.0799,0.65],"kilo":[64.8298,0.71],"lima":[65.6398,0.69],"mike":[66.4298,0.58],"november":[67.1098,0.88],"oscar":[68.0898,0.74],"papa":[68.9298,0.58],"quebec":[69.6098,0.5],"romeo":[70.2098,0.83],"sierra":[71.1398,0.76],"tango":[71.9998,0.75],"uniform":[72.8498,0.84],"victor":[73.7898,0.63],"whiskey":[74.5197,0.72],"xray":[75.3397,0.78],"yankee":[76.2197,0.5],"zulu":[76.8197,0.8],"1":[77.7197,0.62],"2":[78.4397,0.6],"3":[79.1397,0.6],"4":[79.8397,0.54],"5":[80.4797,0.38],"6":[80.9597,0.59],"7":[81.6497,0.59],"8":[82.3397,0.42],"9":[82.8597,0.79],"0":[83.7497,0.8],"attention":[84.6497,0.71]},"deep":{"alpha":[85.4596,0.71],"bravo":[86.2696,0.74],"charlie":[87.1096,0.66],"delta":[87.8696,0.66],"echo":[88.6296,0.63],"foxtrot":[89.3596,0.85],"golf":[90.3096,0.49],"hotel":[90.8995,0.79],"india":[91.7895,0.69],"juliet":[92.5795,0.65],"kilo":[93.3295,0.71],"lima":[94.1395,0.69],"mike":[94.9294,0.58],"november":[95.6094,0.88],"oscar":[96.5894,0.74],"papa":[97.4294,0.58],"quebec":[98.1094,0.5],"romeo":[98.7094,0.83],"sierra":[99.6394,0.76],"tango":[100.4994,0.75],"uniform":[101.3494,0.84],"victor":[102.2894,0.63],"whiskey":[103.0194,0.72],"xray":[103.8394,0.78],"yankee":[104.7194,0.5],"zulu":[105.3194,0.8],"1":[106.2194,0.62],"2":[106.9394,0.6],"3":[107.6394,0.6],"4":[108.3394,0.54],"5":[108.9794,0.38],"6":[109.4594,0.59],"7":[110.1493,0.59],"8":[110.8393,0.42],"9":[111.3593,0.79],"0":[112.2493,0.8],"attention":[113.1493,0.71]},"young":{"alpha":[113.9593,0.71],"bravo":[114.7693,0.74],"charlie":[115.6093,0.66],"delta":[116.3693,0.66],"echo":[117.1293,0.63],"foxtrot":[117.8592,0.85],"golf":[118.8092,0.49],"hotel":[119.3992,0.79],"india":[120.2892,0.69],"juliet":[121.0791,0.65],"kilo":[121.8291,0.71],"lima":[122.6391,0.69],"mike":[123.4291,0.58],"november":[124.1091,0.88],"oscar":[125.0891,0.74],"papa":[125.9291,0.58],"quebec":[126.6091,0.5],"romeo":[127.2091,0.83],"sierra":[128.139,0.76],"tango":[128.999,0.75],"uniform":[129.849,0.84],"victor":[130.789,0.63],"whiskey":[131.519,0.72],"xray":[132.339,0.78],"yankee":[133.219,0.5],"zulu":[133.819,0.8],"1":[134.719,0.62],"2":[135.439,0.6],"3":[136.139,0.6],"4":[136.839,0.54],"5":[137.479,0.38],"6":[137.959,0.59],"7":[138.649,0.59],"8":[139.339,0.42],"9":[139.859,0.79],"0":[140.7489,0.8],"attention":[141.6489,0.71]}};
const SPEAKERS = Object.keys(VOICES);

function noiseLoop(ctx, seconds, fill) {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * seconds);
  const buf = ctx.createBuffer(2, len, sr);
  for (let c = 0; c < 2; c++) fill(buf.getChannelData(c), sr, c);
  // Crossfade the loop seam.
  const fade = Math.floor(sr * 0.25);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < fade; i++) {
      const t = i / fade;
      d[i] = d[i] * t + d[len - fade + i] * (1 - t);
    }
  }
  return buf;
}

const GEN = {
  white: (ctx) => noiseLoop(ctx, 6, (d) => { for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.3; }),
  pink: (ctx) => noiseLoop(ctx, 6, (d) => {
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.06;
      b6 = w * 0.115926;
    }
  }),
  brown: (ctx) => noiseLoop(ctx, 6, (d) => {
    let b = 0;
    for (let i = 0; i < d.length; i++) { b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = b * 2.5; }
  }),
  campfire: (ctx) => noiseLoop(ctx, 14, (d, sr) => {
    let b = 0, h = 0;
    for (let i = 0; i < d.length; i++) {
      b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02; // low roar
      h += ((Math.random() * 2 - 1) - h) * 0.3; // hiss
      const flick = 0.6 + 0.4 * Math.sin(i / sr * 1.3) * Math.sin(i / sr * 0.37);
      d[i] = b * 1.4 * flick + h * 0.012;
    }
    const pops = Math.floor((d.length / sr) * 7);
    for (let k = 0; k < pops; k++) {
      const at = Math.floor(Math.random() * (d.length - 2000));
      const big = Math.random() < 0.15;
      const amp = (big ? rand(0.4, 0.8) : rand(0.05, 0.25));
      const decay = big ? rand(60, 200) : rand(15, 60);
      let lp = 0;
      for (let j = 0; j < 1500; j++) {
        lp += ((Math.random() * 2 - 1) - lp) * 0.6;
        d[at + j] += amp * Math.exp(-j / decay) * lp;
      }
    }
  }),
  stream: (ctx) => noiseLoop(ctx, 12, (d, sr) => {
    let p = 0, q = 0;
    for (let i = 0; i < d.length; i++) {
      p += ((Math.random() * 2 - 1) - p) * 0.15;
      q += (p - q) * 0.5;
      d[i] = (p - q) * 0.25;
    }
    // Bubbles: tiny rising sine blips.
    const n = Math.floor((d.length / sr) * 28);
    for (let k = 0; k < n; k++) {
      const at = Math.floor(Math.random() * (d.length - sr * 0.06));
      const f = rand(500, 1800);
      const dur = Math.floor(sr * rand(0.02, 0.05));
      const amp = rand(0.02, 0.08);
      let ph = 0;
      for (let j = 0; j < dur; j++) {
        ph += (2 * Math.PI * f * (1 + (j / dur) * 0.6)) / sr;
        d[at + j] += Math.sin(ph) * amp * Math.sin((Math.PI * j) / dur);
      }
    }
  }),
  rain: (ctx) => noiseLoop(ctx, 10, (d, sr) => {
    let p = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      p += (w - p) * 0.55;
      d[i] = (w - p) * 0.12;
    }
    const drops = Math.floor((d.length / sr) * 60);
    for (let k = 0; k < drops; k++) {
      const at = Math.floor(Math.random() * (d.length - 400));
      const amp = rand(0.02, 0.12);
      for (let j = 0; j < 300; j++) d[at + j] += amp * Math.exp(-j / 25) * (Math.random() * 2 - 1);
    }
  }),
  ocean: (ctx) => makeWaves(ctx, 18),
  wind: (ctx) => noiseLoop(ctx, 24, (d, sr, ch) => {
    // Real gusts: a wide, rushing band that rises in pitch as the gust builds, a whistle
    // that sings at the top of each gust, and a low buffeting rumble. The gust pattern repeats
    // exactly every 24 s, so the loop has no seam.
    const w0 = (2 * Math.PI) / 24;
    let l1 = 0, b1 = 0, l2 = 0, b2 = 0, rum = 0;
    const ph = ch ? 0.7 : 0; // left and right gust slightly apart
    for (let i = 0; i < d.length; i++) {
      const t = i / sr;
      let g = 0.45 + 0.35 * Math.sin(w0 * t + ph) + 0.22 * Math.sin(3 * w0 * t + 1.3 + ph) + 0.12 * Math.sin(7 * w0 * t + 0.4) + 0.06 * Math.sin(17 * w0 * t + 2);
      g = Math.max(0, Math.min(1.15, g));
      const n = Math.random() * 2 - 1;
      // rushing band
      const fc1 = 260 + 620 * g + 90 * Math.sin(11 * w0 * t);
      const f1 = 2 * Math.sin((Math.PI * fc1) / sr);
      l1 += f1 * b1; const h1 = n - l1 - 0.22 * b1; b1 += f1 * h1;
      // whistle
      const fc2 = 650 + 1100 * g + 60 * Math.sin(23 * w0 * t + ph);
      const f2 = 2 * Math.sin((Math.PI * fc2) / sr);
      l2 += f2 * b2; const h2 = n - l2 - 0.035 * b2; b2 += f2 * h2;
      // buffeting rumble
      rum += (n - rum) * 0.004;
      d[i] = 3.4 * (b1 * 0.11 * (0.12 + 1.25 * g) + b2 * 0.018 * g * g * g + rum * 1.6 * (0.25 + g));
    }
  }),
  night: (ctx) => makeCrickets(ctx, 14),
  vinyl: (ctx) => noiseLoop(ctx, 5.4, (d, sr, ch) => {
    // A record playing between songs: warm surface hiss, a dense bed of tiny soft crackles,
    // an occasional rounder pop, low rumble, and a faint tick once per turn (33⅓ rpm = 1.8 s,
    // so the 5.4 s loop holds exactly three turns).
    const n = d.length;
    const crack = new Float32Array(n);
    const dense = Math.floor((n / sr) * 55);
    for (let k = 0; k < dense; k++) {
      const at = Math.floor(Math.random() * (n - 200));
      const amp = Math.pow(Math.random(), 2.2) * 0.07;
      const decay = rand(4, 14);
      const sign = Math.random() < 0.5 ? -1 : 1;
      for (let j = 0; j < 60; j++) crack[at + j] += sign * amp * Math.exp(-j / decay) * (j < 2 ? 0.5 : 1);
    }
    const pops = Math.floor((n / sr) * rand(0.6, 1.4));
    for (let k = 0; k < pops; k++) {
      const at = Math.floor(Math.random() * (n - 900));
      const amp = rand(0.08, 0.2);
      for (let j = 0; j < 900; j++) crack[at + j] += amp * Math.exp(-j / 70) * Math.sin(j * 0.09) * (Math.random() * 0.6 + 0.7);
    }
    for (let r = 0; r < 3; r++) {
      const at = Math.floor((r * 1.8 + 0.37) * sr) + (ch ? 3 : 0);
      for (let j = 0; j < 500; j++) crack[at + j] += 0.05 * Math.exp(-j / 60) * Math.sin(j * 0.05);
    }
    let pink = 0, warm = 0, rumble = 0, lp1 = 0, lp2 = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      pink += (w - pink) * 0.22; // soft hiss, mostly below 2 kHz
      warm += (pink - warm) * 0.5;
      rumble += (w - rumble) * 0.003;
      // Two gentle low-pass stages take the sharp edge off every click.
      lp1 += (crack[i] - lp1) * 0.32;
      lp2 += (lp1 - lp2) * 0.42;
      d[i] = 2.6 * (warm * 0.018 + rumble * 0.55 + lp2 * 1.5);
    }
  })
};

function makeThunder(ctx) {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * 7);
  const buf = ctx.createBuffer(2, len, sr);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    let b = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      b = (b + 0.03 * (Math.random() * 2 - 1)) / 1.015;
      b2 += (b - b2) * 0.05;
      const t = i / sr;
      const env = Math.min(1, t / 0.15) * Math.exp(-t / 1.8) * (1 + 0.6 * Math.sin(t * 9) * Math.exp(-t));
      d[i] = b2 * env * 6;
    }
  }
  return buf;
}

// Ambiences the drifting journey moves between.
const DRIFT_POOL = ['wind', 'ocean', 'numbers', 'poesie', 'stikhi', 'stream', 'night', 'rain', 'campfire', 'storm', 'vinyl'];

export class Ambience {
  constructor(ctx, dest) {
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.out.connect(dest);
    this.volume = 0.5;
    this.id = 'off';
    this.cache = {};
    this.sets = [];
    this.userBuffers = {}; // id -> AudioBuffer for the player's own sounds
    this.driftTimer = null;
    this.favourites = []; // ids for the rotating fade
    this.onPlaying = null; // tells the screen which ambience is playing
  }

  /** Make one of the player's own recordings available (id like 'user:abc'). */
  async addUserSound(id, arrayBuffer) {
    this.userBuffers[id] = await this.ctx.decodeAudioData(arrayBuffer.slice(0));
  }

  async select(id) {
    if (id === this.id) return;
    clearTimeout(this.driftTimer);
    this.sets.forEach((set) => this.stopSet(set, 3));
    this.id = id;
    if (id === 'off') return;
    if (id === 'drift') return this.startDrift();
    if (id === 'rotate') return this.startRotate();
    this.playSet(id, 4);
    this.onPlaying?.(id);
  }

  // ---- the drifting journey: one ambience melts into the next ----
  startDrift() {
    const pool = [...DRIFT_POOL, ...Object.keys(this.userBuffers)];
    const recent = [];
    const next = (first) => {
      if (this.id !== 'drift') return;
      let pick = first ? 'wind' : null;
      if (!pick) {
        const options = pool.filter((x) => !recent.includes(x));
        pick = options[Math.floor(Math.random() * options.length)];
      }
      recent.push(pick);
      if (recent.length > 2) recent.shift();
      const playing = this.sets.find((x) => !x.stopping);
      if (playing && playing.id === pick) { this.driftTimer = setTimeout(() => next(false), rand(45, 95) * 1000); return; }
      const old = this.sets.filter((s) => !s.stopping);
      this.playSet(pick, first ? 5 : 10);
      old.forEach((s) => this.stopSet(s, 12));
      this.onPlaying?.(pick);
      this.driftTimer = setTimeout(() => next(false), rand(45, 95) * 1000);
    };
    next(true);
  }

  // ---- rotating fade: your favourite ambiences in turn, each melting into the next ----
  startRotate() {
    let i = 0;
    const next = (first) => {
      if (this.id !== 'rotate') return;
      // Read the favourites each time, so changes to the stars take effect.
      const list = this.favourites.filter((x) => x !== 'off' && x !== 'drift' && x !== 'rotate' && (GEN[x] || x === 'numbers' || x === 'poesie' || x === 'stikhi' || x === 'storm' || this.userBuffers[x]));
      if (!list.length) { this.onPlaying?.(null); this.driftTimer = setTimeout(() => next(first), 3000); return; }
      const pick = list[i % list.length];
      i++;
      const playing = this.sets.find((x) => !x.stopping);
      if (playing && playing.id === pick) { this.driftTimer = setTimeout(() => next(false), rand(45, 95) * 1000); return; }
      const old = this.sets.filter((s) => !s.stopping);
      this.playSet(pick, first ? 5 : 10);
      old.forEach((s) => this.stopSet(s, 12));
      this.onPlaying?.(pick);
      this.driftTimer = setTimeout(() => next(false), rand(45, 95) * 1000);
    };
    next(true);
  }

  playSet(id, fadeIn) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.value = 0;
    g.connect(this.out);
    const set = { id, g, srcs: [], timers: [], alive: true };
    this.sets.push(set);
    // Fade in, then keep "breathing": slow swells up and down so it never sits flat.
    g.gain.setTargetAtTime(0.85, ctx.currentTime, fadeIn / 3);
    const breathe = () => {
      if (!set.alive || set.stopping) return;
      g.gain.setTargetAtTime(rand(0.5, 1), ctx.currentTime, rand(2.5, 4.5));
      set.timers.push(setTimeout(breathe, rand(7000, 14000)));
    };
    set.timers.push(setTimeout(breathe, fadeIn * 1000 + 2000));

    if (id === 'numbers') { this.startNumbers(set); return set; }
    if (id === 'poesie') { this.startPoesie(set); return set; }
    // Pushkin, “Я помню чудное мгновенье” (1825), read slowly by a synthesized Russian voice.
    if (id === 'stikhi') { this.startReading(set, 'pushkin.mp3', 1.05); return set; }
    let buffer;
    if (id.startsWith('user:')) buffer = this.userBuffers[id];
    else {
      const base = id === 'storm' ? 'rain' : id;
      if (!GEN[base]) return set;
      if (!this.cache[base]) this.cache[base] = GEN[base](ctx);
      buffer = this.cache[base];
    }
    if (!buffer) return set;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.connect(g);
    src.start(ctx.currentTime, Math.random() * buffer.duration * 0.5);
    set.srcs.push(src);
    if (id === 'storm') {
      if (!this.cache.thunder) this.cache.thunder = makeThunder(ctx);
      if (!this.cache.crack) {
        // The sharp crack of a close strike: a short burst of bright noise.
        const sr = ctx.sampleRate, n = Math.floor(sr * 0.6);
        const b = ctx.createBuffer(2, n, sr);
        for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) { const t = i / sr; d[i] = (Math.random() * 2 - 1) * Math.exp(-t / 0.09) * (t < 0.004 ? t / 0.004 : 1); } }
        this.cache.crack = b;
      }
      // Thunder: some far-off rolls, some close strikes with a crack, sometimes a second rumble.
      const boom = (when, near, level) => {
        const t = ctx.createBufferSource();
        t.buffer = this.cache.thunder;
        t.playbackRate.value = near ? rand(0.95, 1.15) : rand(0.6, 0.85); // slower = farther and deeper
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = near ? 2400 : 650;
        const tg = ctx.createGain(); tg.gain.value = level;
        t.connect(lp).connect(tg).connect(g);
        t.start(when);
        set.srcs.push(t);
        if (near) {
          const c = ctx.createBufferSource(); c.buffer = this.cache.crack;
          const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
          const cg = ctx.createGain(); cg.gain.value = level * 0.55;
          c.connect(hp).connect(cg).connect(g);
          c.start(when);
          set.srcs.push(c);
        }
      };
      const roll = () => {
        if (!set.alive) return;
        const near = Math.random() < 0.35;
        const now = ctx.currentTime;
        boom(now, near, near ? rand(1.3, 1.9) : rand(0.8, 1.3));
        if (Math.random() < 0.45) boom(now + rand(1.5, 3.5), false, rand(0.5, 0.9)); // a second rumble rolls in
        if (set.srcs.length > 40) set.srcs = set.srcs.slice(-20);
        set.timers.push(setTimeout(roll, rand(7000, 18000)));
      };
      set.timers.push(setTimeout(roll, rand(1500, 5000)));
    }
    return set;
  }

  // Verlaine, read by a synthesized French voice with chorus and a long reverb
  // (Chanson d'automne, and the start of Il pleure dans mon cœur — public domain).
  // Spoken readings (French poetry, Chekhov…) are streamed from the file instead of being
  // decoded into memory, so even several minutes of reading cost almost nothing.
  startPoesie(set) { this.startReading(set, 'poesie.mp3', 1.05); }

  startReading(set, file, level = 1) {
    const ctx = this.ctx;
    const audio = new Audio();
    audio.src = new URL('./sounds/' + file, document.baseURI).href;
    audio.preload = 'auto';
    audio.preservesPitch = false;
    let node;
    try { node = ctx.createMediaElementSource(audio); } catch (e) { console.warn('reading unavailable', e); return; }
    const send = ctx.createGain();
    send.gain.value = level; // clear and fairly dry, about as present as the numbers station
    node.connect(send).connect(set.g);
    set.srcs.push({ stop: () => { audio.pause(); audio.removeAttribute('src'); audio.load(); try { node.disconnect(); } catch {} } });
    const read = () => {
      if (!set.alive) return;
      audio.currentTime = 0;
      audio.playbackRate = 0.97 + Math.random() * 0.04; // never quite the same twice
      audio.play().catch((e) => console.warn('reading could not play', e));
    };
    // A pause of 20–45 s after each reading, then it starts again.
    audio.addEventListener('ended', () => { if (set.alive) set.timers.push(setTimeout(read, rand(20000, 45000))); });
    set.timers.push(setTimeout(read, rand(1500, 4000)));
  }

  async startNumbers(set) {
    const ctx = this.ctx;
    if (!this.cache.voice) {
      try {
        const res = await fetch(new URL('./sounds/numbers.mp3', document.baseURI));
        this.cache.voice = await ctx.decodeAudioData(await res.arrayBuffer());
      } catch (e) {
        console.warn('numbers voice missing', e);
        return;
      }
    }
    if (!set.alive) return;
    // Shortwave radio: band-limited, a little distorted, hiss and slow fading.
    const bp1 = ctx.createBiquadFilter(); bp1.type = 'highpass'; bp1.frequency.value = 380;
    const bp2 = ctx.createBiquadFilter(); bp2.type = 'lowpass'; bp2.frequency.value = 2600;
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = (i / 1023) * 2 - 1; curve[i] = Math.tanh(x * 2.2); }
    shaper.curve = curve;
    const fade = ctx.createGain();
    fade.gain.value = 0.75;
    const fl = ctx.createOscillator(); fl.frequency.value = 0.07;
    const fg = ctx.createGain(); fg.gain.value = 0.22;
    fl.connect(fg).connect(fade.gain); fl.start();
    bp1.connect(bp2).connect(shaper).connect(fade).connect(set.g);
    if (!this.cache.pink) this.cache.pink = GEN.pink(ctx);
    const hiss = ctx.createBufferSource(); hiss.buffer = this.cache.pink; hiss.loop = true;
    const hg = ctx.createGain(); hg.gain.value = 0.18;
    const hbp = ctx.createBiquadFilter(); hbp.type = 'bandpass'; hbp.frequency.value = 1500; hbp.Q.value = 0.6;
    hiss.connect(hbp).connect(hg).connect(set.g); hiss.start();
    set.srcs.push(fl, hiss);

    const digits = mobyDigits();
    let pos = Math.floor(Math.random() * digits.length / 5) * 5; // pick up mid-transmission
    let t = ctx.currentTime + 0.5;
    // A speaker reads; every so often someone else takes over.
    let speaker = SPEAKERS[Math.floor(Math.random() * SPEAKERS.length)];
    const switchSpeaker = () => {
      const others = SPEAKERS.filter((x) => x !== speaker);
      speaker = others[Math.floor(Math.random() * others.length)];
    };
    const say = (word, when) => {
      const [off, dur] = VOICES[speaker][word];
      const s = ctx.createBufferSource();
      s.buffer = this.cache.voice;
      s.connect(bp1);
      s.start(when, off, dur);
      set.srcs.push(s);
      return dur;
    };
    // Call sign "Mike Delta one-eight-five-one" (Moby-Dick, 1851), three times.
    const CALL = ['mike', 'delta', '1', '8', '5', '1'];
    const intro = () => {
      t += say('attention', t) + 0.9;
      for (let k = 0; k < 3; k++) { for (const w of CALL) t += say(w, t) + 0.16; t += 0.9; }
      t += say('attention', t) + 1.4;
    };
    const outro = () => { for (let k = 0; k < 5; k++) t += say('0', t) + 0.18; t += 4; };
    intro();
    const pump = () => {
      if (!set.alive) return;
      while (t < ctx.currentTime + 2) {
        t += say(String(digits[pos]), t) + 0.18;
        pos++;
        if (pos % 5 === 0) {
          t += 1.1;
          if (Math.random() < 0.08) switchSpeaker();
        }
        if (pos >= digits.length) { pos = 0; outro(); switchSpeaker(); intro(); }
      }
      if (set.srcs.length > 60) set.srcs = set.srcs.slice(-30); // forget finished words
      set.timers.push(setTimeout(pump, 500));
    };
    pump();
  }

  stopSet(set, seconds) {
    if (set.stopping) return;
    set.stopping = true;
    set.g.gain.cancelScheduledValues(this.ctx.currentTime);
    set.g.gain.setTargetAtTime(0, this.ctx.currentTime, seconds / 4);
    setTimeout(() => {
      set.alive = false;
      set.timers.forEach(clearTimeout);
      set.srcs.forEach((s) => { try { s.stop(); } catch {} });
      try { set.g.disconnect(); } catch {}
      this.sets = this.sets.filter((x) => x !== set);
    }, seconds * 1000 + 600);
  }

  setVolume(v) {
    this.volume = v;
    if (this.on) this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.2);
  }

  /** Bring the ambience in or out (seconds = fade time). */
  setOn(on, seconds = 1) {
    this.on = on;
    this.out.gain.setTargetAtTime(on ? this.volume : 0, this.ctx.currentTime, Math.max(0.05, seconds / 4));
  }
}

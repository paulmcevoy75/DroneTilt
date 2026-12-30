// Sound sources used by the engine.
//   SustainVoice  — one held note made of oscillators, noise and filters
//   StrikePlayer  — piano / felt piano / flamenco guitar: struck or plucked notes
//   buffer makers — noise, crickets, waves, impulse responses

export const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
export const rand = (a, b) => a + Math.random() * (b - a);

// ---------------------------------------------------------------- buffers
export function makeNoise(ctx, seconds) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

export function makeImpulse(ctx, seconds, decay) {
  const rate = ctx.sampleRate;
  const len = Math.floor(rate * seconds);
  const buf = ctx.createBuffer(2, len, rate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) {
      const env = Math.min(1, i / (rate * 0.02)) * Math.pow(1 - i / len, decay);
      d[i] = (Math.random() * 2 - 1) * env;
    }
  }
  return buf;
}

// Crickets. A real field-cricket chirp is 3–5 very fast "pulses" (each a
// sharp tick that rings briefly and drops slightly in pitch), repeated a few
// times a second, never quite regularly. Several near insects plus a soft
// chorus of distant ones (duller and quieter), and a faint tree-cricket trill.
export function makeCrickets(ctx, seconds = 14) {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * seconds);
  const buf = ctx.createBuffer(2, len, sr);
  const L = buf.getChannelData(0);
  const R = buf.getChannelData(1);
  const addPulse = (t0, f, amp, pan, bright) => {
    const start = Math.floor(t0 * sr);
    const dur = Math.floor(sr * rand(0.011, 0.017));
    let ph = Math.random() * 6.28;
    for (let i = 0; i < dur && start + i < len; i++) {
      const x = i / dur;
      const env = Math.min(1, i / (sr * 0.0008)) * Math.exp(-x * 4.5);
      const fi = f * (1 - 0.035 * x); // tiny pitch fall within the pulse
      ph += (2 * Math.PI * fi) / sr;
      const v = (Math.sin(ph) + bright * 0.18 * Math.sin(2 * ph)) * env * amp;
      L[start + i] += v * (1 - pan) * 0.5;
      R[start + i] += v * (1 + pan) * 0.5;
    }
  };
  // Near and distant field crickets.
  const bugs = [];
  for (let k = 0; k < 4; k++) bugs.push({ f: rand(4100, 4900), amp: rand(0.18, 0.32), pan: rand(-0.8, 0.8), bright: 1, period: rand(0.32, 0.55) });
  for (let k = 0; k < 10; k++) bugs.push({ f: rand(3800, 5200), amp: rand(0.02, 0.06), pan: rand(-1, 1), bright: 0.2, period: rand(0.3, 0.7) });
  for (const b of bugs) {
    let t = rand(0, b.period);
    let presence = rand(0.6, 1);
    while (t < seconds - 0.3) {
      presence = Math.min(1, Math.max(0.15, presence + rand(-0.15, 0.15))); // comes and goes
      if (Math.random() < 0.08) { t += rand(0.8, 2.5); continue; } // pauses now and then
      const pulses = 3 + Math.floor(Math.random() * 3);
      const gap = rand(0.024, 0.032);
      for (let p = 0; p < pulses; p++) addPulse(t + p * gap * rand(0.95, 1.05), b.f * rand(0.995, 1.005), b.amp * presence * (p === 0 ? 0.7 : 1), b.pan, b.bright);
      t += b.period * rand(0.85, 1.2);
    }
  }
  // A soft, steady tree-cricket trill underneath (lower pitch, very fast pulsing).
  const trF = rand(2700, 3100);
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const puls = Math.pow(0.5 + 0.5 * Math.sin(2 * Math.PI * 48 * t), 6);
    const swell = 0.5 + 0.5 * Math.sin(2 * Math.PI * 0.07 * t + 1);
    const v = Math.sin(2 * Math.PI * trF * t) * puls * swell * 0.03;
    L[i] += v * 0.7;
    R[i] += v;
  }
  // Night air: a few short echoes off the surroundings, and very soft hiss.
  for (const [ch, d1, d2] of [[L, 0.043, 0.071], [R, 0.051, 0.083]]) {
    const a1 = Math.floor(sr * d1), a2 = Math.floor(sr * d2);
    for (let i = len - 1; i >= a2; i--) ch[i] += ch[i - a1] * 0.22 + ch[i - a2] * 0.12;
    let lp = 0;
    for (let i = 0; i < len; i++) { lp += ((Math.random() * 2 - 1) - lp) * 0.02; ch[i] += lp * 0.02; }
  }
  // Smooth the loop seam.
  const fade = Math.floor(sr * 0.3);
  for (const ch of [L, R]) for (let i = 0; i < fade; i++) { const x = i / fade; ch[i] = ch[i] * x + ch[len - fade + i] * (1 - x); }
  return buf;
}

// Ocean swell: brown noise shaped into slow incoming waves.
export function makeWaves(ctx, seconds = 18) {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * seconds);
  const buf = ctx.createBuffer(2, len, sr);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    let b = 0;
    let w = 0;
    for (let i = 0; i < len; i++) {
      b = (b + 0.02 * (Math.random() * 2 - 1)) * 0.998;
      w += (Math.random() * 2 - 1 - w) * 0.25; // brighter hiss for the wash
      const t = i / sr;
      const phase = ((t / (seconds / 2)) + c * 0.07) % 1; // two waves per loop
      const swell = Math.pow(Math.sin(Math.PI * phase), 3);
      const wash = phase > 0.45 ? Math.exp(-(phase - 0.45) * 6) : 0;
      d[i] = b * 3 * (0.3 + swell) + w * 0.12 * wash;
    }
  }
  return buf;
}

// ---------------------------------------------------------------- sustained voice
// Shared movement for one sound ("layer"). Instead of every voice running its own
// vibrato, tremolo, filter-sweep and wow generators, the voices share two sets
// (odd and even voices get slightly different rates, so they still drift apart).
// This roughly halves the processing a sound needs.
export class LayerMods {
  constructor(ctx, preset, noiseBuffer) {
    this.ctx = ctx;
    this.p = preset;
    this.nodes = [];
    const lfo = (rate, depth, delay = 0) => {
      const o = ctx.createOscillator();
      o.frequency.value = rate;
      const g = ctx.createGain();
      g.gain.value = depth;
      o.connect(g);
      o.start(ctx.currentTime + delay);
      this.nodes.push(o, g);
      return g;
    };
    const two = (fn) => [fn(0), fn(1)];
    this.vib = two((k) => lfo(preset.vibrato.rate * (k ? 1.09 : 0.93), preset.vibrato.depth * rand(0.8, 1.1), rand(0, 0.5)));
    this.wow = preset.wow ? two((k) => {
      // Two slow, unrelated waves per set make the sag uneven.
      const g = ctx.createGain();
      this.nodes.push(g);
      for (const m of [1, 1.618]) lfo((preset.wow.rate / m) * (k ? 1.13 : 0.88), preset.wow.depth / m, rand(0, 3)).connect(g);
      return g;
    }) : null;
    const tr = preset.tremolo;
    this.trem = tr && tr.depth ? two((k) => lfo(tr.rate * (preset.leslie ? 1 : k ? 1.21 : 0.83), tr.depth)) : null;
    if (preset.filter && preset.filter.lfoDepth) {
      const f = preset.filter;
      this.filt = two((k) => lfo(f.lfoRate * (k ? 1.25 : 0.8), f.lfoDepth, rand(0, 4)));
      this.filtBass = lfo(f.lfoRate * 0.9, f.lfoDepth * 0.5, rand(0, 4));
    }
    if (preset.leslie) this.leslie = two((k) => lfo(preset.leslie.rate, preset.leslie.pan * (k ? -1 : 1)));
    if (preset.noise && noiseBuffer) {
      // One shared noise source; each voice filters it at its own pitch.
      this.noise = ctx.createBufferSource();
      this.noise.buffer = noiseBuffer;
      this.noise.loop = true;
      this.noise.start(ctx.currentTime, rand(0, 1.8));
      this.nodes.push(this.noise);
    }
  }

  drift() {
    const now = this.ctx.currentTime;
    for (const g of this.vib) g.gain.setTargetAtTime(this.p.vibrato.depth * rand(0.6, 1.3), now, 2);
  }

  dispose() {
    for (const n of this.nodes) {
      try { if (n.stop) n.stop(); } catch {}
      try { n.disconnect(); } catch {}
    }
    this.nodes = [];
  }
}

export class SustainVoice {
  constructor(engine, preset, midi, index, total, dest, swell = true, mods) {
    const ctx = engine.ctx;
    this.ctx = ctx;
    this.p = preset;
    this.isBass = index === 0;
    const v = index % 2;
    this.level = (preset.gain * (this.isBass ? preset.bassGain : 1)) / Math.sqrt(total);
    this.offset = preset.spread ? rand(-preset.spread, preset.spread) : 0; // out-of-tune singers
    this.nodes = [];
    const track = (n) => (this.nodes.push(n), n);

    this.out = track(ctx.createGain());
    this.out.gain.value = 0;
    this.pan = track(ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain());
    if (this.pan.pan) {
      const side = index % 2 ? -1 : 1;
      this.pan.pan.value = this.isBass ? 0 : side * (0.18 + 0.14 * Math.floor((index - 1) / 2)) + rand(-0.05, 0.05);
      if (mods.leslie && !this.isBass) mods.leslie[v].connect(this.pan.pan);
    }
    this.amp = track(ctx.createGain());
    this.mix = track(ctx.createGain());

    if (preset.vowels) {
      this.formants = preset.vowels[Math.floor(Math.random() * preset.vowels.length)].map(([f, q, g]) => {
        const bp = track(ctx.createBiquadFilter());
        bp.type = 'bandpass';
        bp.frequency.value = f;
        bp.Q.value = q;
        const gg = track(ctx.createGain());
        gg.gain.value = g;
        this.mix.connect(bp).connect(gg).connect(this.amp);
        return { bp, gg };
      });
    } else {
      const f = preset.filter;
      this.filter = track(ctx.createBiquadFilter());
      this.filter.type = f.type;
      this.filter.frequency.value = f.freq * (this.isBass ? 0.7 : 1);
      this.filter.Q.value = f.q;
      this.baseCutoff = this.filter.frequency.value;
      if (mods.filt) (this.isBass ? mods.filtBass : mods.filt[v]).connect(this.filter.frequency);
      this.mix.connect(this.filter).connect(this.amp);
    }

    const tr = preset.tremolo || { depth: 0 };
    this.amp.gain.value = 1 - tr.depth;
    if (mods.trem) mods.trem[v].connect(this.amp.gain);

    const pitchMods = [mods.vib[v], mods.wow?.[v]].filter(Boolean);
    const f0 = mtof(midi);
    // Chord sounds keep their sub-octave layers off the bass voice (too muddy);
    // bass sounds are built around them.
    let layers = preset.bassOnly ? preset.layers : preset.layers.filter((L) => !(this.isBass && L.ratio < 1));
    if (!layers.length) layers = preset.layers.slice(0, 1);
    if (engine.light && layers.length > 2) {
      layers = layers.slice().sort((a, b) => b.gain - a.gain).slice(0, 2).map((L) => ({ ...L, gain: L.gain * 1.15 }));
    }
    this.oscs = layers.map((L) => {
      const o = track(ctx.createOscillator());
      if (Array.isArray(L.wave)) o.setPeriodicWave(engine.wave(L.wave));
      else o.type = L.wave;
      o.frequency.value = f0 * L.ratio;
      o.detune.value = L.detune + this.offset + rand(-2, 2);
      const g = track(ctx.createGain());
      g.gain.value = L.gain;
      o.connect(g).connect(this.mix);
      for (const m of pitchMods) m.connect(o.detune);
      o.start();
      return { o, L };
    });

    const noises = preset.noise ? [].concat(preset.noise) : [];
    this.noises = [];
    for (const n of noises.slice(0, engine.light ? 2 : 3)) {
      const bp = track(ctx.createBiquadFilter());
      bp.type = 'bandpass';
      bp.frequency.value = f0 * n.ratio;
      bp.Q.value = n.q;
      const ng = track(ctx.createGain());
      ng.gain.value = n.gain * (this.isBass ? 0.6 : 1);
      mods.noise.connect(bp).connect(ng).connect(this.mix);
      for (const m of pitchMods) m.connect(bp.detune);
      this.noises.push({ bp, ratio: n.ratio });
    }

    this.amp.connect(this.pan).connect(this.out).connect(dest);
    const now = ctx.currentTime;
    if (swell) {
      this.out.gain.setValueAtTime(0, now);
      this.out.gain.setTargetAtTime(this.level, now, preset.attack / 3);
    } else {
      this.out.gain.setValueAtTime(this.level, now);
    }
  }

  setNote(midi, seconds) {
    const now = this.ctx.currentTime;
    const f0 = mtof(midi);
    const tc = Math.max(0.005, seconds / 4);
    for (const { o, L } of this.oscs) o.frequency.setTargetAtTime(f0 * L.ratio, now, tc);
    for (const n of this.noises) n.bp.frequency.setTargetAtTime(f0 * n.ratio, now, tc);
  }

  drift() {
    const now = this.ctx.currentTime;
    const p = this.p;
    for (const { o, L } of this.oscs) {
      o.detune.setTargetAtTime(L.detune + this.offset + rand(-p.drift, p.drift), now, rand(1, 2.5));
    }
    if (p.ornament && !this.isBass && Math.random() < p.ornament.chance) {
      // A quick flick up to a neighbour note and back (grace note / vocal ornament).
      const t = now + rand(0.05, 0.9);
      for (const { o, L } of this.oscs) {
        const base = L.detune + this.offset;
        o.detune.setValueAtTime(base + p.ornament.cents, t);
        o.detune.setValueAtTime(base, t + p.ornament.dur);
      }
    }
    if (this.filter && p.brightDrift) {
      this.filter.frequency.setTargetAtTime(this.baseCutoff * (1 + rand(-p.brightDrift, p.brightDrift)), now, 2);
    }
    if (this.formants && p.vowels.length > 1 && Math.random() < 0.35) {
      const a = p.vowels[Math.floor(Math.random() * p.vowels.length)];
      const b = p.vowels[Math.floor(Math.random() * p.vowels.length)];
      const t = Math.random();
      this.formants.forEach(({ bp, gg }, i) => {
        bp.frequency.setTargetAtTime(a[i][0] * (1 - t) + b[i][0] * t, now, 1.8);
        gg.gain.setTargetAtTime(a[i][2] * (1 - t) + b[i][2] * t, now, 1.8);
      });
    }
    this.out.gain.setTargetAtTime(this.level * rand(0.82, 1.08), now, 1.5);
  }

  dispose() {
    for (const n of this.nodes) {
      try { if (n.stop) n.stop(); } catch {}
      try { n.disconnect(); } catch {}
    }
    this.nodes = [];
  }
}

// ---------------------------------------------------------------- struck & plucked
// Notes are rendered once into small audio buffers (cached), then played back.

const noteCache = new Map();

/** Additive piano tone with stretched partials, detuned strings and per-partial decay. */
function renderPianoNote(ctx, midi, opts) {
  const key = `p${midi}-${opts.felt}-${opts.bright}`;
  if (noteCache.has(key)) return noteCache.get(key);
  const sr = 24000;
  const f0 = mtof(midi);
  const dur = Math.min(10, Math.max(3.5, 9 - (midi - 40) * 0.1)) * (opts.decay || 1);
  const len = Math.floor(sr * dur);
  const buf = new AudioBuffer({ length: len, sampleRate: sr, numberOfChannels: 1 });
  const d = buf.getChannelData(0);
  const B = 0.00012 * Math.pow(2, (midi - 60) / 18); // string stiffness stretches the partials
  const maxN = Math.min(24, Math.floor((sr * 0.42) / f0));
  const bright = opts.bright;
  for (let n = 1; n <= maxN; n++) {
    const fn = n * f0 * Math.sqrt(1 + B * n * n);
    let a = Math.pow(n, -(1.4 - bright * 0.7)) * Math.exp(-n / (5 + bright * 9)); // soft hammer: few high partials
    if (opts.felt) a *= Math.exp(-n / 3.5);
    if (n === 7 || n === 14) a *= 0.35; // hammer strike-point notch
    const t60 = (dur * 0.9) / (1 + (n - 1) * 0.35 * (1 + (midi - 50) / 60));
    const strings = n > 8 || midi < 40 ? [0] : midi < 52 ? [-0.6, 0.6] : [-0.8, 0, 0.9];
    const kSlow = Math.exp(-6.9 / (t60 * sr));
    const kFast = kSlow * kSlow * kSlow;
    for (const cents of strings) {
      const w = (2 * Math.PI * fn * Math.pow(2, cents / 1200)) / sr;
      const ph = Math.random() * 6.28;
      const c2 = 2 * Math.cos(w);
      let s1 = Math.sin(ph - w);
      let s2 = Math.sin(ph - 2 * w);
      // Less of the quick-dying "prompt" sound for the upper partials: no clang.
      const prompt = n > 3 ? 0.18 : 0.32;
      let eFast = (prompt * a) / strings.length;
      let eSlow = ((1 - prompt) * a) / strings.length;
      const stop = 1e-4 * a;
      for (let i = 0; i < len; i++) {
        const s0 = c2 * s1 - s2; // recursive sine oscillator
        s2 = s1;
        s1 = s0;
        const env = eFast + eSlow;
        d[i] += env * s0;
        eFast *= kFast;
        eSlow *= kSlow;
        if (env < stop) break;
      }
    }
  }
  const thump = Math.floor(sr * (opts.felt ? 0.03 : 0.012));
  let lp = 0;
  for (let i = 0; i < thump; i++) {
    lp += ((Math.random() * 2 - 1) - lp) * (opts.felt ? 0.05 : 0.25);
    d[i] += lp * (1 - i / thump) * (opts.felt ? 0.25 : 0.04);
  }
  let peak = 0;
  for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(d[i]));
  const attack = Math.floor(sr * (opts.felt ? 0.016 : 0.022)); // a rounded, unhurried onset
  for (let i = 0; i < len; i++) {
    d[i] /= peak || 1;
    if (i < attack) d[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / attack);
    if (i > len - 400) d[i] *= (len - i) / 400;
  }
  noteCache.set(key, buf);
  return buf;
}

/** Karplus–Strong plucked nylon string. */
function renderPluck(ctx, midi, bright = 0.5) {
  const key = `g${midi}-${bright}`;
  if (noteCache.has(key)) return noteCache.get(key);
  const sr = 32000;
  const f0 = mtof(midi);
  const len = Math.floor(sr * 2.6);
  const buf = new AudioBuffer({ length: len, sampleRate: sr, numberOfChannels: 1 });
  const d = buf.getChannelData(0);
  const period = sr / f0;
  const N = Math.floor(period);
  const frac = period - N;
  const line = new Float32Array(N + 2);
  // Excitation: filtered noise burst (finger on nylon is soft).
  let lp = 0;
  for (let i = 0; i < line.length; i++) {
    lp += ((Math.random() * 2 - 1) - lp) * (0.35 + bright * 0.5);
    line[i] = lp;
  }
  const loss = 0.996 - Math.max(0, (midi - 60)) * 0.0004;
  let idx = 0;
  let prev = 0;
  for (let i = 0; i < len; i++) {
    const a = line[idx];
    const b = line[(idx + 1) % line.length];
    const v = a + (b - a) * frac;
    const out = loss * 0.5 * (v + prev);
    prev = v;
    line[idx] = out;
    idx = (idx + 1) % (N + 1);
    d[i] = v;
  }
  let peak = 0;
  for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(d[i]));
  for (let i = 0; i < len; i++) {
    d[i] /= peak || 1;
    if (i > len - 600) d[i] *= (len - i) / 600;
  }
  noteCache.set(key, buf);
  return buf;
}

// ---------------------------------------------------------------- preparing notes ahead of time
// Renders struck/plucked notes in the background, one at a time between frames,
// so they're ready before they're needed. A new request replaces the old queue.
let prepQueue = [];
let prepTimer = null;

export function noteReady(preset, midi) {
  return noteCache.has(preset.kind === 'flamenco' ? `g${midi}-0.55` : `p${midi}-${preset.piano.felt}-${preset.piano.bright}`);
}

export function prepareNotes(preset, midis, onProgress) {
  clearTimeout(prepTimer);
  if (!preset.kind) { prepQueue = []; onProgress?.(0, 0); return; }
  const todo = [...new Set(midis)].filter((m) => !noteReady(preset, m));
  // Middle of the range first: those notes are used most.
  todo.sort((a, b) => Math.abs(a - 60) - Math.abs(b - 60));
  prepQueue = todo;
  const total = todo.length;
  const work = () => {
    const m = prepQueue.shift();
    if (m === undefined) { onProgress?.(total, total); return; }
    if (preset.kind === 'flamenco') renderPluck(null, m, 0.55);
    else renderPianoNote(null, m, preset.piano);
    onProgress?.(total - prepQueue.length, total);
    prepTimer = setTimeout(work, 16); // let the screen and head tracking breathe
  };
  onProgress?.(0, total);
  prepTimer = setTimeout(work, 30);
}

export class StrikePlayer {
  constructor(engine, preset, notes, dest) {
    this.engine = engine;
    this.ctx = engine.ctx;
    this.p = preset;
    this.dest = dest;
    this.notes = notes.slice();
    this.active = []; // { src, g, t }
    this.voices = []; // for drift loop compatibility
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.05;
    this.pan = notes.map((_, i) => (i === 0 ? 0 : (i % 2 ? -1 : 1) * (0.15 + 0.12 * Math.floor((i - 1) / 2))));
    this.body = this.ctx.createBiquadFilter();
    this.body.type = 'peaking';
    this.body.frequency.value = preset.kind === 'flamenco' ? 220 : 120;
    this.body.Q.value = 0.8;
    this.body.gain.value = 3;
    this.out = this.ctx.createGain();
    this.out.gain.value = preset.gain;
    this.body.connect(this.out).connect(dest);
    if (preset.kind === 'piano') this.strikeAll(0.65);
  }

  buffer(midi) {
    if (this.p.kind === 'flamenco') return renderPluck(this.ctx, midi, 0.55);
    return renderPianoNote(this.ctx, midi, this.p.piano);
  }

  play(i, midi, vel, when, dur, panOverride) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.buffer(midi);
    const g = ctx.createGain();
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const level = vel * (i === 0 ? this.p.bassGain : 1) * 0.5;
    g.gain.setValueAtTime(level, when);
    if (dur) {
      g.gain.setValueAtTime(level, when + dur);
      g.gain.linearRampToValueAtTime(0, when + dur + 0.25);
    }
    src.connect(g);
    if (pan) { pan.pan.value = panOverride ?? this.pan[i] ?? 0; g.connect(pan).connect(this.body); }
    else g.connect(this.body);
    src.start(when);
    const stopAt = when + (dur ? dur + 0.3 : src.buffer.duration);
    src.stop(stopAt);
    const rec = { src, g, i, stopAt };
    this.active.push(rec);
    src.onended = () => {
      this.active = this.active.filter((r) => r !== rec);
      try { g.disconnect(); pan?.disconnect(); } catch {}
    };
  }

  damp(filter) {
    // Lift the dampers on notes that are changing.
    const now = this.ctx.currentTime;
    for (const r of this.active) {
      if (filter && !filter(r)) continue;
      r.g.gain.cancelScheduledValues(now);
      r.g.gain.setValueAtTime(r.g.gain.value, now);
      r.g.gain.setTargetAtTime(0, now, 0.12);
      try { r.src.stop(now + 0.8); } catch {}
    }
  }

  strikeAll(vel) {
    // A gentle roll from the bass up, the top voices a little softer.
    const now = this.ctx.currentTime + 0.02;
    let t = now;
    this.notes.forEach((m, i) => {
      this.play(i, m, vel * rand(0.8, 0.95) * (i === 0 ? 1 : 0.85), t);
      t += this.p.kind === 'piano' ? rand(0.03, 0.075) : rand(0.004, 0.018);
    });
  }

  setNotes(notes, strike) {
    const changed = notes.map((m, i) => m !== this.notes[i]);
    this.notes = notes.slice();
    if (this.p.kind === 'piano') {
      if (strike) {
        this.damp();
        this.bloomAt = this.ctx.currentTime + rand(3, 6);
        this.strikeAll(0.62);
      } else {
        changed.forEach((c, i) => {
          if (!c) return;
          this.damp((r) => r.i === i);
          this.play(i, notes[i], 0.6, this.ctx.currentTime + 0.02);
        });
      }
    } else if (strike) {
      this.damp();
      this.step = 0;
      this.nextTime = this.ctx.currentTime + 0.03;
    }
  }

  // Patterns for the repeating instruments; called often by the engine.
  tick() {
    const p = this.p;
    if (p.kind === 'piano') {
      if (!p.bloom) return;
      // Now and then, softly re-strike one or two notes of the chord.
      const now = this.ctx.currentTime;
      if (!this.bloomAt) this.bloomAt = now + rand(3, 6);
      if (now + 0.15 >= this.bloomAt) {
        const count = Math.random() < 0.3 ? 2 : 1;
        for (let k = 0; k < count; k++) {
          const i = Math.random() < 0.15 ? 0 : 1 + Math.floor(Math.random() * (this.notes.length - 1));
          this.play(i, this.notes[i], rand(0.16, 0.32), this.bloomAt + k * rand(0.05, 0.4));
        }
        this.bloomAt += rand(2.5, 6.5);
      }
      return;
    }
    const horizon = this.ctx.currentTime + 0.15;
    while (this.nextTime < horizon) {
      if (p.kind === 'felt') {
        this.dulcimerNote();
      } else {
        this.flamencoTick(horizon);
        return;
      }
      this.step++;
    }
  }

  // Felt piano played like a hammered dulcimer: phrases built from rhythmic cells
  // (3+3+2, even eighths, triplets, quick rolls), the two hands alternating
  // between chord notes, accents on each cell, breaths between phrases.
  dulcimerNote() {
    const n = this.notes;
    const top = n.length - 1;
    const d = (this.dul ??= { tempo: rand(84, 108), queue: [], phrase: 0 });
    if (!d.queue.length) {
      // Build the next phrase: 2–4 cells, then maybe a rest.
      d.tempo = Math.min(120, Math.max(72, d.tempo + rand(-6, 6)));
      const s16 = 60 / d.tempo / 4; // one sixteenth
      const CELLS = [[3, 3, 2], [2, 2, 2, 2], [3, 3, 2], [4, 2, 2], [2, 2, 4], [1.333, 1.333, 1.334, 4], [6, 2]];
      const cells = 2 + Math.floor(Math.random() * 3);
      const pickShape = () => { const r = Math.random(); return r < 0.42 ? 'alt' : r < 0.66 ? 'up' : r < 0.9 ? 'down' : 'roll'; };
      let rolled = false;
      for (let c = 0; c < cells; c++) {
        const cell = CELLS[Math.floor(Math.random() * CELLS.length)];
        let shape = pickShape();
        if (shape === 'roll' && rolled) shape = 'alt'; // at most one roll per phrase
        if (shape === 'roll') rolled = true;
        // Two "hammers": a pair of chord notes to alternate between, or a run.
        const a = 1 + Math.floor(Math.random() * top);
        const b2 = 1 + ((a - 1 + 1 + Math.floor(Math.random() * Math.max(1, top - 1))) % top);
        let idx = shape === 'down' ? top : 1;
        cell.forEach((len, k) => {
          let i;
          if (shape === 'alt') i = k % 2 ? b2 : a;
          else if (shape === 'roll') i = a;
          else { i = Math.max(1, Math.min(top, idx)); idx += shape === 'up' ? 1 : -1; }
          if (k === 0 && c === 0 && Math.random() < 0.5) d.queue.push({ i: 0, gap: 0, vel: 0.55 }); // bass under the phrase start
          const accent = k === 0 ? 1.25 : 1;
          if (shape === 'roll' && len >= 2 && k === cell.length - 1) {
            // A quick tremolo roll on one note, swelling a little.
            const r = Math.round(len * 2);
            for (let j = 0; j < r; j++) d.queue.push({ i, gap: (len * s16) / r, vel: (0.3 + 0.15 * (j / r)) * accent });
          } else d.queue.push({ i, gap: len * s16, vel: rand(0.36, 0.46) * accent });
        });
      }
      d.phrase++;
      if (Math.random() < 0.45) d.queue.push({ rest: rand(0.6, 2.2) });
    }
    const ev = d.queue.shift();
    if (ev.rest) { this.nextTime += ev.rest; return; }
    const i = Math.min(ev.i, top);
    this.play(i, n[i], ev.vel * rand(0.9, 1.08), this.nextTime + rand(0, 0.012), i === 0 ? 2.4 : rand(0.9, 1.6));
    // The bass note is played with the first note of the cell, not before it.
    this.nextTime += ev.gap ? ev.gap * rand(0.96, 1.04) : 0;
  }

  // A small group of guitarists, each drifting in and out on their own,
  // with loose, rubato timing: tremolo, wandering arpeggios, bass notes, strums.
  flamencoTick(horizon) {
    const now = this.ctx.currentTime;
    if (!this.players) {
      const mk = (kind, pan, on) => ({ kind, pan, active: on, until: now + rand(4, 12), next: now + rand(0.05, 1.5), step: 0, tempo: rand(0.85, 1.15) });
      this.players = [mk('tremolo', 0.25, true), mk('arpeggio', -0.35, Math.random() < 0.6), mk('bass', 0, true), mk('strum', -0.1, false)];
    }
    const n = this.notes;
    const top = n.length - 1;
    for (const p of this.players) {
      // Come in and out: play for a while, rest for a while.
      if (now > p.until) {
        p.active = !p.active;
        p.until = now + (p.active ? rand(5, 15) : rand(5, 16));
        p.next = Math.max(p.next, now + rand(0.1, 0.8));
        p.tempo = Math.min(1.3, Math.max(0.75, p.tempo + rand(-0.15, 0.15)));
      }
      // At least one guitarist is always playing.
      if (!this.players.some((x) => x.active)) { p.active = true; p.until = now + rand(5, 12); }
      while (p.active && p.next < horizon) {
        const t = p.next;
        if (p.kind === 'tremolo') {
          // p-i-a-m-i: thumb then four fast repeats of a melody note, which wanders.
          const pos = p.step % 5;
          if (pos === 0) {
            this.play(Math.floor(Math.random() * Math.max(1, top)), n[Math.floor(Math.random() * Math.max(1, top))], 0.75 * rand(0.8, 1.05), t, undefined, p.pan);
            if (Math.random() < 0.35) p.melody = 1 + Math.floor(Math.random() * top);
          } else {
            const m = p.melody ?? top;
            this.play(m, n[Math.min(m, top)], rand(0.3, 0.5), t, 0.45, p.pan);
          }
          p.next += (0.13 / p.tempo) * rand(0.8, 1.25) + (pos === 4 && Math.random() < 0.15 ? rand(0.2, 0.7) : 0);
        } else if (p.kind === 'arpeggio') {
          const dir = (p.dir ??= 1);
          p.idx = ((p.idx ?? 0) + dir + n.length) % n.length;
          if (Math.random() < 0.2) p.dir = -dir;
          this.play(p.idx, n[p.idx] + (Math.random() < 0.15 ? 12 : 0), rand(0.3, 0.6), t, rand(0.8, 1.6), p.pan);
          p.next += (rand(0.18, 0.42) / p.tempo) + (Math.random() < 0.12 ? rand(0.4, 1.2) : 0);
        } else if (p.kind === 'bass') {
          this.play(0, n[0], rand(0.55, 0.85), t, undefined, p.pan);
          p.next += rand(0.9, 2.8) / p.tempo;
        } else {
          // A quick strum across all strings, down or up; now and then.
          const order = Math.random() < 0.5 ? [...n.keys()] : [...n.keys()].reverse();
          const vel = rand(0.35, 0.65);
          order.forEach((i, k) => this.play(i, n[i], vel * rand(0.8, 1), t + k * rand(0.012, 0.028), rand(0.6, 1.2), p.pan));
          p.next += rand(3, 9);
        }
        p.step++;
      }
      if (!p.active) p.next = Math.max(p.next, now);
    }
  }

  drift() {}

  prefetch(notes) {
    for (const m of notes) this.buffer(m);
  }

  dispose() {
    for (const r of this.active) { try { r.src.stop(); } catch {} }
    this.active = [];
    try { this.out.disconnect(); this.body.disconnect(); } catch {}
  }
}

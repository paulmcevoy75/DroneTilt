// The drone engine.
//
//   layers + sub bass → bus → head-turn volume → tone (lows/highs) → dry + reverb → drone master → compressor → speaker
//   ambience ──────────────────────────────────────────────────────────── ambience out ──↗
//
// Each sound is a "layer". Switching sounds builds a new layer and crossfades
// slowly from the old one; the old one is then taken apart.
import { SustainVoice, LayerMods, StrikePlayer, makeNoise, makeImpulse, makeCrickets, makeWaves, mtof } from './synth.js';
import { PRESETS, GROUPS, presetById } from './presets.js';
import { Ambience } from './ambience.js';

export { PRESETS, GROUPS, presetById };

function buildDelayReverb(ctx, input, rt60, times = [0.0371, 0.0413, 0.0479, 0.0537, 0.0593, 0.0671]) {
  const out = ctx.createGain();
  out.gain.value = 0.28;
  times.forEach((t, i) => {
    const d = ctx.createDelay(0.2);
    d.delayTime.value = t;
    const damp = ctx.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = 2600;
    damp.Q.value = -3.01;
    const fb = ctx.createGain();
    fb.gain.value = Math.min(0.97, Math.pow(10, (-3 * t) / rt60));
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    if (pan.pan) pan.pan.value = i % 2 ? -0.7 : 0.7;
    input.connect(d);
    d.connect(damp).connect(fb).connect(d);
    damp.connect(pan).connect(out);
  });
  return out;
}

function driveCurve(amount) {
  const n = 1024;
  const c = new Float32Array(n);
  const k = 1 + amount * 6;
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    c[i] = Math.tanh(k * x) / Math.tanh(k);
  }
  return c;
}

export class DroneEngine {
  constructor() {
    this.ctx = null;
    this.preset = PRESETS[0];
    this.notes = null;
    this.glide = 0.8;
    this.volume = 0.75;
    this.reverbMix = 0.4;
    this.playing = false;
    this.paused = false;
    this.waveCache = new Map();
    this.layer = null;
    this.oldLayers = [];
    this.crossfade = 4.5;
    this.light = false;
    this.subMode = 0; // 0 off, 1 = an octave below the bass, 2 = two octaves
    this.tone = 0; // -1 warm … +1 bright
    this.perfDb = 0;
  }

  async init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    try {
      // 32 kHz covers everything up to 16 kHz (far above these sounds) with a third
      // less work than 48 kHz; a bigger buffer gives the phone more slack.
      this.ctx = new AC({ latencyHint: 'playback', sampleRate: 32000 });
    } catch {
      try { this.ctx = new AC({ latencyHint: 'playback' }); } catch { this.ctx = new AC(); }
    }
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
    const ctx = this.ctx;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 12;
    comp.ratio.value = 3;
    comp.attack.value = 0.05;
    comp.release.value = 0.4;
    // A last gain stage that can briefly duck everything (while the phone rotates).
    this.duckGain = ctx.createGain();
    comp.connect(this.duckGain).connect(ctx.destination);

    this.master = ctx.createGain();
    this.master.gain.value = 0;
    // miditilt can silence the drone while its notes go out as MIDI.
    this.droneOut = ctx.createGain();
    this.droneOut.gain.value = this.droneMuted ? 0 : 1;
    this.master.connect(this.droneOut).connect(comp);

    this.bus = ctx.createGain();
    this.perf = ctx.createGain();
    this.lowShelf = ctx.createBiquadFilter();
    this.lowShelf.type = 'lowshelf';
    this.lowShelf.frequency.value = 220;
    this.highShelf = ctx.createBiquadFilter();
    this.highShelf.type = 'highshelf';
    this.highShelf.frequency.value = 2400;
    this.bus.connect(this.perf).connect(this.lowShelf).connect(this.highShelf);

    this.dry = ctx.createGain();
    this.wet = ctx.createGain();
    this.revSend = ctx.createGain();
    this.revSend.channelCount = 1;
    this.revSend.channelCountMode = 'explicit';
    const revHP = ctx.createBiquadFilter();
    revHP.type = 'highpass';
    revHP.frequency.value = 160;
    this.revLP = ctx.createBiquadFilter();
    this.revLP.type = 'lowpass';
    this.revLP.frequency.value = 4500;
    this.reverbNode = ctx.createConvolver();
    this.reverbNode.buffer = makeImpulse(ctx, 3.8, 2.4);
    this.convIn = ctx.createGain();
    this.fdnIn = ctx.createGain();
    const fdnOut = buildDelayReverb(ctx, this.fdnIn, 2.8);

    this.highShelf.connect(this.dry).connect(this.master);
    this.highShelf.connect(this.revSend);
    this.revSend.connect(revHP);
    revHP.connect(this.convIn).connect(this.reverbNode);
    revHP.connect(this.fdnIn);
    fdnOut.connect(this.revLP);
    this.revLP.connect(this.wet).connect(this.master);
    this.applyReverbType(true);
    this.setReverb(this.reverbMix);
    this.setTone(this.tone);

    // Octave bass: an orchestral bass section (several bowed basses, slightly out of
    // step with each other) plus a sine for weight. Its overtones sit where phone
    // and small speakers can play them, so it's heard, not just felt.
    this.subGain = ctx.createGain();
    this.subGain.gain.value = 0;
    const subLP = ctx.createBiquadFilter();
    subLP.type = 'lowpass';
    subLP.frequency.value = 650;
    subLP.Q.value = 0.6;
    const body = ctx.createBiquadFilter(); // the wooden body of the instruments
    body.type = 'peaking';
    body.frequency.value = 220;
    body.Q.value = 1.1;
    body.gain.value = 5;
    const vib = ctx.createOscillator();
    vib.frequency.value = 4.6;
    const vibDepth = ctx.createGain();
    vibDepth.gain.value = 4; // cents
    vib.connect(vibDepth);
    vib.start();
    this.subOscs = [];
    for (const [type, cents, g] of [['sawtooth', -8, 0.26], ['sawtooth', 7, 0.26], ['sawtooth', 0, 0.2], ['sine', 0, 0.35]]) {
      const o = ctx.createOscillator();
      o.type = type;
      o.detune.value = cents;
      if (type !== 'sine') vibDepth.connect(o.detune);
      const og = ctx.createGain();
      og.gain.value = g;
      o.connect(og).connect(subLP);
      o.start();
      this.subOscs.push(o);
    }
    subLP.connect(body).connect(this.subGain).connect(this.bus);

    this.ambience = new Ambience(ctx, comp);
    this.noiseBuffer = makeNoise(ctx, 2);
    this.extraBuffers = {};
    // Prepare the surf and cricket recordings in the background, so choosing
    // Sea Storm or Singing Earth later doesn't make the phone stop to build them.
    setTimeout(() => { this.extraBuffers.waves ||= makeWaves(ctx); }, 4000);
    setTimeout(() => { this.extraBuffers.crickets ||= makeCrickets(ctx); }, 7000);

    this.driftTimer = setInterval(() => {
      this.layer?.voices.forEach((v) => v?.drift());
      this.layer?.mods?.drift();
    }, 1100);
    this.tickTimer = setInterval(() => {
      for (const l of [this.layer, ...this.oldLayers]) l?.player?.tick();
    }, 40);
  }

  wave(partials) {
    const key = partials.join(',');
    if (!this.waveCache.has(key)) {
      this.waveCache.set(key, this.ctx.createPeriodicWave(new Float32Array(partials.length), Float32Array.from(partials)));
    }
    return this.waveCache.get(key);
  }

  // Some sounds put their upper voices an octave up (women's voices) or down (bass clarinet).
  layerNotes(preset, notes) {
    if (!notes) return notes;
    if (preset.bassOnly) {
      // Bass sounds play only the chord's bass note, folded into their own register.
      const [lo, hi] = preset.bassRange || [33, 49];
      let m = notes[0];
      while (m < lo) m += 12;
      while (m > hi) m -= 12;
      return [m];
    }
    const shift = preset.upperShift || 0;
    if (!shift) return notes;
    return notes.map((m, i) => {
      if (i === 0) return m;
      let n = m + shift;
      while (n > 81) n -= 12;
      while (n < 40) n += 12;
      return n;
    });
  }

  makeLayer(notes, swell, startLevel = 0) {
    const ctx = this.ctx;
    const preset = this.preset;
    // The layer's volume is set BEFORE it's connected. (A new GainNode starts at
    // full volume; on a slow phone, building the sound takes long enough that the
    // speaker would otherwise get a burst of it at full level — heard as static.)
    const gain = ctx.createGain();
    gain.gain.value = startLevel;
    gain.gain.setValueAtTime(startLevel, ctx.currentTime);
    let input = gain;
    const extras = [];
    if (preset.drive) {
      const sh = ctx.createWaveShaper();
      sh.curve = driveCurve(preset.drive);
      sh.connect(gain);
      input = sh;
      extras.push(sh);
    }
    if (preset.wetBoost) {
      const send = ctx.createGain();
      send.gain.value = preset.wetBoost;
      gain.connect(send).connect(this.revSend);
      extras.push(send);
    }
    const layer = { gain, input, voices: [], extras, player: null, timer: null, preset, voiceTimers: [] };
    const ln = this.layerNotes(preset, notes);
    if (preset.kind) {
      layer.player = new StrikePlayer(this, preset, ln, input);
    } else {
      layer.mods = new LayerMods(ctx, preset, this.noiseBuffer);
      // Build voices a few at a time so the phone never has to do it all at once.
      ln.forEach((m, i) => {
        const make = () => {
          if (layer.disposed) return;
          const cur = this.layerNotes(preset, this.notes || notes);
          layer.voices[i] = new SustainVoice(this, preset, cur[i] ?? m, i, ln.length, input, swell, layer.mods);
        };
        if (i === 0) make();
        else layer.voiceTimers.push(setTimeout(make, i * 70));
      });
    }
    if (preset.extra) {
      for (const [kind, g] of Object.entries(preset.extra)) {
        if (!this.extraBuffers[kind]) this.extraBuffers[kind] = kind === 'crickets' ? makeCrickets(ctx) : makeWaves(ctx);
        const src = ctx.createBufferSource();
        src.buffer = this.extraBuffers[kind];
        src.loop = true;
        const eg = ctx.createGain();
        eg.gain.value = g;
        src.connect(eg).connect(gain);
        src.start(ctx.currentTime, Math.random() * 4);
        extras.push(src, eg);
      }
    }
    if (preset.longVerb) {
      // Long, slowly decaying tails (a big delay-network reverb) after this sound only.
      const lv = preset.longVerb;
      const send = ctx.createGain();
      send.gain.value = lv.mix;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = lv.tone;
      gain.connect(send).connect(lp);
      const out = buildDelayReverb(ctx, lp, lv.rt60, [0.0797, 0.0911, 0.1031, 0.1123, 0.1259, 0.1381]);
      out.connect(this.bus);
      extras.push(send, lp, out);
    }
    if (preset.darkEvents) this.scheduleDarkEvents(layer);
    layer.level = startLevel;
    gain.connect(this.bus);
    return layer;
  }

  // Musical Wind: every so often a distant rumble, a low moan or a creak drifts past.
  scheduleDarkEvents(layer) {
    const ctx = this.ctx;
    const next = () => {
      if (layer.disposed) return;
      const t = ctx.currentTime + 0.05;
      const bass = this.notes ? this.notes[0] : 40;
      const kind = Math.random();
      const env = ctx.createGain();
      env.gain.value = 0;
      env.connect(layer.gain);
      let src, stopAt;
      if (kind < 0.45) {
        // Low rumble: filtered noise swelling up and away.
        src = ctx.createBufferSource(); src.buffer = this.noiseBuffer; src.loop = true;
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 60 + Math.random() * 90; bp.Q.value = 2.5;
        bp.frequency.linearRampToValueAtTime(bp.frequency.value * 0.6, t + 8);
        src.connect(bp).connect(env);
        const up = 2 + Math.random() * 3, down = 4 + Math.random() * 4;
        env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(0.5, t + up); env.gain.linearRampToValueAtTime(0, t + up + down);
        stopAt = t + up + down + 0.2;
      } else if (kind < 0.8) {
        // Distant moan: a dark tone an octave or two under the chord, sagging in pitch.
        src = ctx.createOscillator(); src.type = 'sawtooth';
        src.frequency.value = 440 * Math.pow(2, (bass - 12 * (1 + (Math.random() < 0.5)) - 69) / 12);
        src.detune.setValueAtTime(0, t); src.detune.linearRampToValueAtTime(-60 - Math.random() * 80, t + 7);
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260; lp.Q.value = 3;
        src.connect(lp).connect(env);
        env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(0.12, t + 3); env.gain.linearRampToValueAtTime(0, t + 7.5);
        stopAt = t + 7.7;
      } else {
        // A creak: a narrow, ringing band of noise, briefly.
        src = ctx.createBufferSource(); src.buffer = this.noiseBuffer; src.loop = true;
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 300 + Math.random() * 600; bp.Q.value = 30;
        bp.frequency.linearRampToValueAtTime(bp.frequency.value * (0.8 + Math.random() * 0.4), t + 2);
        src.connect(bp).connect(env);
        env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(1.2, t + 0.6); env.gain.linearRampToValueAtTime(0, t + 2.2);
        stopAt = t + 2.4;
      }
      src.start(t); src.stop(stopAt);
      src.onended = () => { try { env.disconnect(); } catch {} };
      layer.voiceTimers.push(setTimeout(next, (7 + Math.random() * 12) * 1000));
    };
    layer.voiceTimers.push(setTimeout(next, (4 + Math.random() * 6) * 1000));
  }

  static shape(t, from, to) {
    const rc = 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, t)));
    return to > from ? from + (to - from) * Math.pow(rc, 0.75) : to + (from - to) * Math.pow(1 - rc, 0.75);
  }

  layerLevel(layer, time) {
    const f = layer.fade;
    if (!f) return layer.level ?? 0;
    if (time <= f.t0) return f.from;
    if (time >= f.t0 + f.dur) return f.to;
    return DroneEngine.shape((time - f.t0) / f.dur, f.from, f.to);
  }

  fadeLayer(layer, to, seconds) {
    const g = layer.gain.gain;
    const now = this.ctx.currentTime;
    const from = this.layerLevel(layer, now);
    g.cancelScheduledValues(now);
    g.setValueAtTime(from, now);
    const steps = 32;
    for (let k = 1; k <= steps; k++) g.linearRampToValueAtTime(DroneEngine.shape(k / steps, from, to), now + (seconds * k) / steps);
    layer.fade = { t0: now, dur: seconds, from, to };
  }

  retireLayer(layer, seconds) {
    if (!layer || layer.retiring) return;
    layer.retiring = true;
    this.fadeLayer(layer, 0, seconds);
    layer.timer = setTimeout(() => this.disposeLayer(layer), (seconds + 0.6) * 1000);
    this.oldLayers.push(layer);
  }

  disposeLayer(layer) {
    layer.disposed = true;
    clearTimeout(layer.timer);
    layer.voiceTimers.forEach(clearTimeout);
    layer.voices.forEach((v) => v?.dispose());
    layer.mods?.dispose();
    layer.player?.dispose();
    for (const n of layer.extras) {
      try { if (n.stop) n.stop(); } catch {}
      try { n.disconnect(); } catch {}
    }
    try { layer.gain.disconnect(); } catch {}
    this.oldLayers = this.oldLayers.filter((l) => l !== layer);
  }

  /** Resolves false if stop() was pressed while the audio was still waking up. */
  async start() {
    const gen = (this.startGen = (this.startGen || 0) + 1);
    this.starting = true;
    await this.init();
    if (this.ctx.state !== 'running') await this.ctx.resume();
    if (gen !== this.startGen) return false; // stopped, or started again, meanwhile
    this.starting = false;
    clearTimeout(this.stopTimer);
    this.playing = true;
    this.paused = false;
    this.ending = false;
    if (!this.layer && this.notes) {
      this.layer = this.makeLayer(this.notes, true, 1); // its voices swell in by themselves
    }
    this.updateSub(true);
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.4);
    this.ambience.setOn(true, 2);
    return true;
  }

  stop(seconds = 1.6) {
    if (this.starting) { this.starting = false; this.startGen++; } // cancels a start still waking up
    if (!this.ctx || !this.playing) return;
    this.playing = false;
    this.paused = false;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(0, now, seconds / 5);
    this.ambience.setOn(false, seconds);
    this.subGain.gain.setTargetAtTime(0, now, seconds / 5);
    clearTimeout(this.stopTimer);
    this.stopTimer = setTimeout(() => {
      [...this.oldLayers, this.layer].filter(Boolean).forEach((l) => this.disposeLayer(l));
      this.layer = null;
      this.ending = false;
    }, seconds * 1000 + 800);
  }

  /** Short fade to silence; resume picks up the same chord. */
  pause(ambienceToo) {
    if (!this.playing || this.paused) return;
    this.paused = true;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(0, now, 0.45); // a gradual fade, about two seconds
    if (ambienceToo) this.ambience.setOn(false, 2.5);
  }

  resume() {
    if (!this.playing || !this.paused) return;
    this.paused = false;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(this.volume, now, 0.3);
    this.ambience.setOn(true, 1.5);
    this.layer?.player?.setNotes(this.layerNotes(this.preset, this.notes), true);
  }

  /** Long, slow fade to silence at the end of a performance (ambience fades too). */
  fadeOutAndStop(seconds = 9) {
    if (!this.playing) return;
    this.ending = true;
    this.stop(seconds);
  }

  /** notes: [bass, ...upper] as MIDI. strike: re-strike struck instruments. */
  setNotes(notes, strike = true) {
    this.wake();
    const first = !this.notes;
    this.notes = notes;
    if (!this.ctx || !this.playing) return;
    for (const layer of [this.layer, ...this.oldLayers]) {
      if (!layer) continue;
      const ln = this.layerNotes(layer.preset, notes);
      if (layer.player) layer.player.setNotes(ln, strike && !this.paused);
      else layer.voices.forEach((v, i) => v && ln[i] != null && v.setNote(ln[i], this.glide));
    }
    this.updateSub(first);
  }

  updateSub(immediate) {
    if (!this.ctx || !this.notes) return;
    const now = this.ctx.currentTime;
    let m = this.notes[0] - 12 * Math.max(1, this.subMode);
    while (m < 24) m += 12; // keep it above ~32 Hz, where it can still be heard
    const target = mtof(m);
    const tc = immediate ? 0.01 : Math.max(0.01, this.glide / 4);
    for (const o of this.subOscs) o.frequency.setTargetAtTime(target, now, tc);
    const level = this.subMode === 0 || !this.playing ? 0 : this.subMode === 1 ? 0.3 : 0.34;
    const lvl = level * (this.preset.kind ? 0.6 : 1); // gentler under piano and guitar
    this.subGain.gain.setTargetAtTime(lvl, now, lvl ? 0.4 : 1.2);
  }

  setSubMode(mode) {
    this.subMode = mode;
    this.updateSub(false);
  }

  setPreset(preset) {
    if (preset === this.preset) return;
    this.preset = preset;
    this.blend();
    this.updateSub(false);
  }

  setLight(on) {
    if (on === this.light) return;
    this.light = on;
    if (this.ctx) this.applyReverbType(false);
    this.blend();
  }

  blend() {
    if (!this.playing || !this.notes || !this.ctx) return;
    this.wake();
    const old = this.layer;
    this.layer = this.makeLayer(this.notes, false, 0);
    // Struck instruments (piano, guitar) come in quickly so their first notes are heard;
    // sustained sounds blend slowly.
    const struck = !!this.layer.preset.kind;
    this.fadeLayer(this.layer, 1, struck ? 0.35 : this.crossfade);
    this.retireLayer(old, this.crossfade);
    // Scrolling quickly through sounds: don't let fading sounds pile up.
    const fading = this.oldLayers.filter((l) => !l.disposed);
    while (fading.length > 2) {
      const l = fading.shift();
      this.fadeLayer(l, 0, 0.3);
      clearTimeout(l.timer);
      l.timer = setTimeout(() => this.disposeLayer(l), 700);
    }
  }

  /** Android can pause the audio system (calls, other apps, screen off). Resume it. */
  wake() {
    if (this.ctx && this.playing && this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }

  applyReverbType(immediate) {
    const now = this.ctx.currentTime;
    const tc = immediate ? 0.001 : 0.3;
    clearTimeout(this.revTimer);
    if (this.light) {
      this.fdnIn.gain.setTargetAtTime(1, now, tc);
      this.convIn.gain.setTargetAtTime(0, now, tc);
      this.revTimer = setTimeout(() => { try { this.reverbNode.disconnect(); } catch {} }, immediate ? 0 : 4500);
    } else {
      try { this.reverbNode.disconnect(); } catch {}
      this.reverbNode.connect(this.revLP);
      this.convIn.gain.setTargetAtTime(1, now, tc);
      this.fdnIn.gain.setTargetAtTime(0, now, tc);
    }
  }

  /** Volume offset (dB) controlled by turning the head. */
  setPerfDb(db) {
    this.perfDb = db;
    if (this.ctx) this.perf.gain.setTargetAtTime(Math.pow(10, db / 20), this.ctx.currentTime, 0.08);
  }

  /** -1 warm (more lows) … 0 as designed … +1 bright (more highs). */
  setTone(t) {
    this.tone = t;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.lowShelf.gain.setTargetAtTime(-t * 9, now, 0.1);
    this.highShelf.gain.setTargetAtTime(t * 9, now, 0.1);
  }

  /** Turn everything down for a moment and bring it back smoothly — used while the phone turns
      between upright and sideways, when the screen is rebuilt and the sound could otherwise click. */
  duck(ms = 1000, depth = 0.2) {
    if (!this.ctx || !this.duckGain || !this.playing) return;
    const g = this.duckGain.gain;
    const now = this.ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.setTargetAtTime(depth, now, 0.03);
    g.setTargetAtTime(1, now + ms / 1000, 0.22);
  }

  /** Silence (or bring back) the drone itself — ambience and readings keep playing. */
  setDroneMuted(m) {
    this.droneMuted = !!m;
    if (this.droneOut) this.droneOut.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.08);
  }

  setVolume(v) {
    this.volume = v;
    if (this.ctx && this.playing && !this.paused) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.1);
  }

  setReverb(mix) {
    this.reverbMix = mix;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.dry.gain.setTargetAtTime(Math.cos((mix * Math.PI) / 2), now, 0.1);
    this.wet.gain.setTargetAtTime(Math.sin((mix * Math.PI) / 2) * 1.4, now, 0.1);
  }

  setGlide(seconds) {
    this.glide = seconds;
  }

  prefetch(notes) {
    const p = this.layer?.player;
    if (p && notes) setTimeout(() => p.prefetch(this.layerNotes(this.preset, notes)), 60);
  }

  async suspend() {
    if (this.ctx && !this.playing) await this.ctx.suspend();
  }
}

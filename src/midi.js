// miditilt: head and hand movements as MIDI.
// Output goes to Web MIDI (Chrome / Edge on a computer or Android Chrome) or, inside the
// Android app, to the phone's own MIDI system through the native bridge (USB MIDI devices,
// the phone itself as a USB MIDI device for a computer, and Bluetooth MIDI devices once
// they're connected).

// ---------- What can be sent from what ----------
// Continuous sources give 0…1 (bipolar ones rest at 0.5).
export const CONT_SOURCES = [
  { id: 'head.tilt', name: 'Head tilt (left ↔ right)', bipolar: true },
  { id: 'head.nod', name: 'Head nod (down ↔ up)', bipolar: true },
  { id: 'head.turn', name: 'Head turn (left ↔ right)', bipolar: true },
  { id: 'R.y', name: 'Right hand height' },
  { id: 'R.x', name: 'Right hand left ↔ right' },
  { id: 'R.pinch', name: 'Right pinch (apart → touching)' },
  { id: 'R.open', name: 'Right hand fist ↔ open' },
  { id: 'R.twist', name: 'Right hand twist (like a knob)', bipolar: true },
  { id: 'R.near', name: 'Right hand distance (far → near)' },
  { id: 'L.y', name: 'Left hand height' },
  { id: 'L.x', name: 'Left hand left ↔ right' },
  { id: 'L.pinch', name: 'Left pinch (apart → touching)' },
  { id: 'L.open', name: 'Left hand fist ↔ open' },
  { id: 'L.twist', name: 'Left hand twist (like a knob)', bipolar: true },
  { id: 'L.near', name: 'Left hand distance (far → near)' }
];
// Triggers: head gestures are taps; hand shapes are held (on while you hold them).
export const TRIG_SOURCES = [
  { id: 'g.nodForward', name: 'Nod forward' },
  { id: 'g.nodBack', name: 'Nod back' },
  { id: 'g.tiltRight', name: 'Tilt right' },
  { id: 'g.tiltLeft', name: 'Tilt left' },
  { id: 'g.tiltRightQuick', name: 'Quick tilt right' },
  { id: 'g.tiltLeftQuick', name: 'Quick tilt left' },
  { id: 'g.tiltRightHold', name: 'Long tilt right' },
  { id: 'g.tiltLeftHold', name: 'Long tilt left' },
  { id: 'g.mouthOpen', name: 'Open mouth' },
  { id: 'R.pinch!', name: 'Right pinch (held)', held: true },
  { id: 'R.fist!', name: 'Right fist (held)', held: true },
  { id: 'R.palm!', name: 'Right open palm (held)', held: true },
  { id: 'R.in!', name: 'Right hand in view', held: true },
  { id: 'L.pinch!', name: 'Left pinch (held)', held: true },
  { id: 'L.fist!', name: 'Left fist (held)', held: true },
  { id: 'L.palm!', name: 'Left open palm (held)', held: true },
  { id: 'L.in!', name: 'Left hand in view', held: true }
];
export const isCont = (src) => CONT_SOURCES.some((s) => s.id === src);
export const sourceName = (src) => [...CONT_SOURCES, ...TRIG_SOURCES].find((s) => s.id === src)?.name || src;

export const CONT_KINDS = [
  { id: 'cc', name: 'Control change (CC)' },
  { id: 'pb', name: 'Pitch bend' },
  { id: 'at', name: 'Channel pressure' }
];
export const TRIG_KINDS = [
  { id: 'cc', name: 'CC (on while held / tap)', num: true },
  { id: 'ccToggle', name: 'CC toggle (on / off)', num: true },
  { id: 'note', name: 'Note (while held / tap)', num: true },
  { id: 'noteToggle', name: 'Note toggle (on / off)', num: true },
  { id: 'pc', name: 'Program change to…', num: true },
  { id: 'pcNext', name: 'Next program' },
  { id: 'pcPrev', name: 'Previous program' },
  { id: 'startStop', name: 'Transport start / stop' },
  { id: 'start', name: 'Transport start' },
  { id: 'stop', name: 'Transport stop' },
  { id: 'app:next', name: 'Drone Tilt: next chord' },
  { id: 'app:prev', name: 'Drone Tilt: previous chord' },
  { id: 'app:play', name: 'Drone Tilt: play / stop' }
];
export const kindNeedsNum = (row) => (isCont(row.src) ? row.kind === 'cc' : !!TRIG_KINDS.find((k) => k.id === row.kind)?.num);

const NOTE_NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
export const noteLabel = (n) => `${NOTE_NAMES[n % 12]}${Math.floor(n / 12) - 1}`;

// ---------- Presets ----------
const row = (src, kind, num = 0, extra = {}) => ({ src, kind, num, ch: 1, min: 0, max: 127, invert: false, on: true, ...extra });
export const PRESETS = [
  {
    id: 'synth', name: 'Synth chords',
    about: 'Chords play as notes on a synth. Right hand: height = filter (CC 74), side to side = mod wheel, twist = pitch bend. Left hand height = volume. A right fist holds the sustain pedal.',
    notes: true,
    rows: [row('R.y', 'cc', 74), row('R.x', 'cc', 1), row('R.twist', 'pb'), row('L.y', 'cc', 7), row('R.fist!', 'cc', 64)]
  },
  {
    id: 'looper', name: 'Looper',
    about: 'Hands-free looper control. Use your looper’s MIDI learn: tap Send on each row while it’s listening. Nod forward = record / play, long tilt left = undo, long tilt right = clear, right pinch = stop.',
    notes: false,
    rows: [row('g.nodForward', 'cc', 80), row('g.tiltLeftHold', 'cc', 81), row('g.tiltRightHold', 'cc', 82), row('R.pinch!', 'cc', 83), row('g.mouthOpen', 'cc', 84)]
  },
  {
    id: 'effects', name: 'Effects pedals',
    about: 'Head tilt is an expression pedal (CC 11) — wah, volume, whammy. Right hand height = effect mix (CC 91). Quick tilts step through programs (patches). Nod forward switches an effect on and off (CC 85).',
    notes: false,
    rows: [row('head.tilt', 'cc', 11), row('R.y', 'cc', 91), row('g.tiltRightQuick', 'pcNext'), row('g.tiltLeftQuick', 'pcPrev'), row('g.nodForward', 'ccToggle', 85)]
  },
  {
    id: 'daw', name: 'Music software (DAW)',
    about: 'For Ableton Live, Logic, Reaper, Cubase, FL Studio… Right hand height / side / twist on CC 20–22 to map to anything; right pinch plays C3 (launch a clip or a sample); nod forward starts and stops the transport; left fist on CC 23.',
    notes: false,
    rows: [row('R.y', 'cc', 20), row('R.x', 'cc', 21), row('R.twist', 'cc', 22), row('R.pinch!', 'note', 60), row('g.nodForward', 'startStop'), row('L.fist!', 'cc', 23)]
  },
  {
    id: 'theremin', name: 'Hands as a controller (no chords)',
    about: 'Both hands as eight knobs: height, side to side, pinch and distance of each hand on CC 14–21.',
    notes: false,
    rows: [row('R.y', 'cc', 14), row('R.x', 'cc', 15), row('R.pinch', 'cc', 16), row('R.near', 'cc', 17), row('L.y', 'cc', 18), row('L.x', 'cc', 19), row('L.pinch', 'cc', 20), row('L.near', 'cc', 21)]
  },
  { id: 'empty', name: 'Start from nothing', about: 'No mappings yet — add your own.', notes: false, rows: [] }
];

export const MIDI_DEFAULTS = {
  on: false,
  out: '', // last chosen output id
  tracking: 'both', // 'head' | 'hands' | 'both'
  droneSound: true,
  swapHands: false,
  notes: { on: true, ch: 1, vel: 90, octave: 0, restrike: false },
  preset: 'synth',
  rows: PRESETS[0].rows.map((r) => ({ ...r }))
};

// ---------- Output ----------
const hex = (bytes) => bytes.map((b) => (b & 255).toString(16).padStart(2, '0')).join('');
const native = () => (typeof window !== 'undefined' && window.DroneTiltNative && 'midiList' in window.DroneTiltNative ? window.DroneTiltNative : null);

export class MidiOutput {
  constructor() {
    this.access = null;
    this.port = null; // a Web MIDI output
    this.nativeOpen = false;
    this.id = '';
    this.name = '';
    this.error = '';
  }

  get supported() { return !!native() || (typeof navigator !== 'undefined' && !!navigator.requestMIDIAccess); }
  get ready() { return !!this.port || this.nativeOpen; }

  /** [{ id, name, via }] */
  async list() {
    const out = [];
    const nb = native();
    if (nb) {
      try {
        for (const d of JSON.parse(nb.midiList() || '[]')) {
          for (let p = 0; p < Math.max(1, d.ports); p++) {
            out.push({ id: `n:${d.id}:${p}`, name: `${d.name}${d.ports > 1 ? ` (port ${p + 1})` : ''}`, via: d.type });
          }
        }
      } catch (e) { this.error = String(e.message || e); }
    }
    if (navigator.requestMIDIAccess) {
      try {
        if (!this.access) {
          this.access = await navigator.requestMIDIAccess({ sysex: false });
          this.access.onstatechange = () => this.onChange?.();
        }
        for (const o of this.access.outputs.values()) out.push({ id: `w:${o.id}`, name: o.name || 'MIDI output', via: 'web' });
      } catch (e) {
        if (!nb) this.error = 'MIDI access was blocked — allow MIDI for this page in the browser’s site settings.';
      }
    }
    return out;
  }

  async open(id) {
    this.close();
    this.id = id || '';
    this.error = '';
    if (!id) return false;
    if (id.startsWith('w:')) {
      if (!this.access) await this.list();
      const o = this.access?.outputs.get(id.slice(2));
      if (!o) { this.error = 'That MIDI output isn’t connected.'; return false; }
      try { await o.open?.(); } catch {}
      this.port = o;
      this.name = o.name;
      return true;
    }
    if (id.startsWith('n:')) {
      const nb = native();
      if (!nb) return false;
      const [, dev, port] = id.split(':');
      nb.midiOpen(Number(dev), Number(port) || 0);
      // The phone opens the device in the background; wait for it.
      for (let i = 0; i < 40; i++) {
        await new Promise((r) => setTimeout(r, 100));
        const st = String(nb.midiStatus() || '');
        if (st.startsWith('open:')) { this.nativeOpen = true; this.name = st.slice(5); return true; }
        if (st.startsWith('error:')) { this.error = st.slice(6).trim(); return false; }
      }
      this.error = 'The MIDI device didn’t answer.';
      return false;
    }
    return false;
  }

  close() {
    if (this.nativeOpen) { try { native()?.midiClose(); } catch {} }
    this.nativeOpen = false;
    this.port = null;
    this.name = '';
  }

  send(bytes) {
    if (this.port) { try { this.port.send(bytes); } catch (e) { this.error = String(e.message || e); } return; }
    if (this.nativeOpen) { try { native().midiSend(hex(bytes)); } catch (e) { this.error = String(e.message || e); } }
  }
}

// ---------- The mapping engine ----------
const clampMidi = (v) => Math.max(0, Math.min(127, Math.round(v)));

export class MidiTilt {
  /**
   * cfg: the saved settings (MIDI_DEFAULTS shape) — changed in place by the screen.
   * out: a MidiOutput. onLog(text): every message sent. onApp(action): 'next' | 'prev' | 'play'.
   */
  constructor(cfg, out, { onLog, onApp } = {}) {
    this.cfg = cfg;
    this.out = out;
    this.onLog = onLog;
    this.onApp = onApp;
    this.sounding = []; // chord notes now on
    this.soundingCh = 1;
    this.last = new Map(); // row → last value sent
    this.lastAt = new Map();
    this.toggles = new Map();
    this.program = new Map();
    this.running = false; // transport
    this.heldNotes = new Map();
    this.quietUntil = 0; // "Send" (MIDI learn) quiets everything else for a moment
    this.values = {}; // latest 0…1 per continuous source (for the meters)
  }

  get live() { return this.cfg.on && this.out.ready; }

  raw(bytes, label, force) {
    if (!this.cfg.on && !force) return;
    if (!this.out.ready) return;
    this.out.send(bytes);
    if (label !== false) this.onLog?.(label || bytes.join(' '));
  }

  cc(ch, num, val, force) { this.raw([0xb0 | (ch - 1), num & 127, clampMidi(val)], `CC ${num} = ${clampMidi(val)} · ch ${ch}`, force); }
  noteOn(ch, n, vel, force) { this.raw([0x90 | (ch - 1), n & 127, clampMidi(vel) || 1], `Note on ${noteLabel(n)} (${n}) vel ${clampMidi(vel)} · ch ${ch}`, force); }
  noteOff(ch, n, force) { this.raw([0x80 | (ch - 1), n & 127, 0], `Note off ${noteLabel(n)} · ch ${ch}`, force); }

  // ---- Continuous: called every frame with the current values (null = not seen) ----
  update(get) {
    const now = performance.now();
    for (const s of CONT_SOURCES) {
      const v = get(s.id);
      if (v != null) this.values[s.id] = v;
    }
    if (!this.live || now < this.quietUntil) return;
    this.cfg.rows.forEach((r, i) => {
      if (!r.on || !isCont(r.src)) return;
      const v = get(r.src);
      if (v == null) return; // not seen: hold where it was
      this.sendCont(r, i, v, now);
    });
  }

  contValue(r, v) {
    const x = r.invert ? 1 - v : v;
    return r.min + (r.max - r.min) * x;
  }

  sendCont(r, i, v, now, force) {
    const x = r.invert ? 1 - v : v;
    let val, bytes, label;
    if (r.kind === 'pb') {
      val = Math.max(0, Math.min(16383, Math.round(x * 16383)));
      bytes = [0xe0 | (r.ch - 1), val & 127, val >> 7];
      label = `Pitch bend ${val - 8192} · ch ${r.ch}`;
    } else {
      val = clampMidi(this.contValue(r, v));
      if (r.kind === 'at') { bytes = [0xd0 | (r.ch - 1), val]; label = `Pressure ${val} · ch ${r.ch}`; }
      else { bytes = [0xb0 | (r.ch - 1), r.num & 127, val]; label = `CC ${r.num} = ${val} · ch ${r.ch}`; }
    }
    if (!force && this.last.get(r) === val) return; // only changes go out (the camera sets the pace)
    this.last.set(r, val);
    this.lastAt.set(r, now);
    this.raw(bytes, label, force);
  }

  // ---- Triggers: head gestures (tap) and hand shapes (on / off) ----
  trigger(src, phase = 'tap', force) {
    if (!force && (!this.cfg.on || performance.now() < this.quietUntil)) return;
    this.cfg.rows.forEach((r) => { if (r.on && r.src === src) this.fire(r, phase, force); });
  }

  fire(r, phase, force) {
    const ch = r.ch;
    const press = phase === 'on' || phase === 'tap';
    const tap = phase === 'tap';
    switch (r.kind) {
      case 'cc':
        if (press) this.cc(ch, r.num, r.max, force);
        if (!press) this.cc(ch, r.num, r.min, force);
        if (tap) setTimeout(() => this.cc(ch, r.num, r.min, force), 180);
        break;
      case 'ccToggle': {
        if (!press) break;
        const on = !this.toggles.get(r);
        this.toggles.set(r, on);
        this.cc(ch, r.num, on ? r.max : r.min, force);
        break;
      }
      case 'note':
        if (press) this.noteOn(ch, r.num, r.max, force);
        if (!press) this.noteOff(ch, r.num, force);
        if (tap) setTimeout(() => this.noteOff(ch, r.num, force), 250);
        break;
      case 'noteToggle': {
        if (!press) break;
        const on = !this.toggles.get(r);
        this.toggles.set(r, on);
        if (on) this.noteOn(ch, r.num, r.max, force); else this.noteOff(ch, r.num, force);
        break;
      }
      case 'pc': if (press) this.program_(ch, r.num, force); break;
      case 'pcNext': if (press) this.program_(ch, ((this.program.get(ch) ?? -1) + 1) & 127, force); break;
      case 'pcPrev': if (press) this.program_(ch, ((this.program.get(ch) ?? 1) + 127) & 127, force); break;
      case 'start': if (press) { this.running = true; this.raw([0xfa], 'Start', force); } break;
      case 'stop': if (press) { this.running = false; this.raw([0xfc], 'Stop', force); } break;
      case 'startStop':
        if (press) { this.running = !this.running; this.raw([this.running ? 0xfa : 0xfc], this.running ? 'Start' : 'Stop', force); }
        break;
      default:
        if (press && r.kind.startsWith('app:') && !force) this.onApp?.(r.kind.slice(4));
    }
  }

  program_(ch, n, force) {
    this.program.set(ch, n);
    this.raw([0xc0 | (ch - 1), n & 127], `Program ${n + 1} · ch ${ch}`, force);
  }

  /** "Send" on one row, for MIDI learn: just that message, everything else quiet for 2.5 s. */
  learn(r) {
    this.quietUntil = performance.now() + 2500;
    if (isCont(r.src)) {
      // A small sweep, so software that learns from movement sees one.
      const vals = [0.5, 0.6, 0.7, 0.6, 0.5];
      vals.forEach((v, k) => setTimeout(() => this.sendCont(r, -1, v, performance.now(), true), k * 60));
    } else this.fire(r, 'tap', true);
  }

  // ---- Chord notes ----
  /** notes: [bass, ...upper] as MIDI; sounding: whether the drone is playing. */
  chord(notes, strike, sounding) {
    const n = this.cfg.notes;
    const want = sounding && this.live && n.on && notes ? [...new Set(notes.map((m) => m + 12 * (n.octave || 0)).filter((m) => m >= 0 && m <= 127))] : [];
    const ch = n.ch;
    if (ch !== this.soundingCh) { this.allChordOff(); this.soundingCh = ch; }
    const restrike = strike && n.restrike;
    const off = restrike ? this.sounding : this.sounding.filter((m) => !want.includes(m));
    const on = restrike ? want : want.filter((m) => !this.sounding.includes(m));
    off.forEach((m) => this.noteOff(ch, m, true));
    on.forEach((m) => this.noteOn(ch, m, n.vel, true));
    this.sounding = want;
  }

  allChordOff() {
    this.sounding.forEach((m) => this.noteOff(this.soundingCh, m, true));
    this.sounding = [];
  }

  /** Everything off on every channel. */
  panic() {
    this.allChordOff();
    for (let ch = 1; ch <= 16; ch++) {
      this.raw([0xb0 | (ch - 1), 64, 0], false, true);
      this.raw([0xb0 | (ch - 1), 123, 0], false, true);
      this.raw([0xb0 | (ch - 1), 120, 0], false, true);
    }
    this.toggles.clear();
    this.onLog?.('All notes off (every channel)');
  }
}

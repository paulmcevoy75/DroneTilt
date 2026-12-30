// The miditilt screen: settings, mappings, monitor and the camera preview with hands.
import { MidiOutput, MidiTilt, PRESETS, MIDI_DEFAULTS, CONT_SOURCES, TRIG_SOURCES, CONT_KINDS, TRIG_KINDS, isCont, kindNeedsNum, noteLabel } from './midi.js';
import { HandState, handFeatures, sideOf } from './hands.js';

const $ = (id) => document.getElementById(id);
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const HAND_LINKS = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];

export const HELP_HTML = `
<p><b>In the Android app</b></p>
<ul>
<li><b>A synth, keyboard, pedal or interface with USB:</b> plug it into the phone (a USB-C “OTG” adapter or cable), tap ↻, and choose it under Output.</li>
<li><b>Into a computer (Ableton, Logic, Reaper…):</b> connect the phone to the computer with a USB cable, pull down the phone’s notifications, tap the USB message and choose <b>MIDI</b>. Back here, choose the USB port under Output. The computer sees the phone as a MIDI input.</li>
<li><b>Bluetooth MIDI:</b> connect the device once with a free app such as “MIDI BLE Connect”; it then shows up here under Output.</li>
</ul>
<p><b>In the web version on a computer</b></p>
<ul>
<li>Use <b>Chrome</b> or <b>Edge</b> and allow MIDI when asked. (Safari has no MIDI.)</li>
<li>Hardware plugged into the computer shows up under Output.</li>
<li>To reach software on the same computer: on Windows, install the free <b>loopMIDI</b> and add a port; on a Mac, turn on the <b>IAC Driver</b> in Audio MIDI Setup. Choose that port here, and enable it as a MIDI input in your software.</li>
</ul>
<p><b>Hand tracking</b> downloads its model (about 8 MB) from Google the first time, so it needs the internet once. Good light and your hands against a plain background help. Hands stay steady about 40–80 cm from the camera.</p>
<p><b>Channels:</b> each mapping has its own MIDI channel; most gear listens on channel 1 unless you change it.</p>`;

export function setupMidi({ engine, tracker, state, save, onApp, toggleCamera, cameraOn }) {
  const cfg = (state.midi = { ...structuredClone(MIDI_DEFAULTS), ...(state.midi || {}) });
  cfg.notes = { ...MIDI_DEFAULTS.notes, ...cfg.notes };
  const out = new MidiOutput();
  const log = [];
  let ledTimer = null;
  let viewOpen = false;
  let listed = false;

  const mt = new MidiTilt(cfg, out, {
    onLog: (text) => {
      log.unshift(text);
      log.length = Math.min(log.length, 9);
      if (viewOpen) $('midiLog').innerHTML = log.map((l) => `<li>${esc(l)}</li>`).join('');
      $('midiLed').classList.add('on');
      clearTimeout(ledTimer);
      ledTimer = setTimeout(() => $('midiLed').classList.remove('on'), 90);
    },
    onApp
  });

  // ---- Chord notes follow the drone ----
  const sounding = () => engine.playing && !engine.paused && !engine.ending;
  const wrap = (name, after) => {
    const f = engine[name].bind(engine);
    engine[name] = (...a) => {
      const r = f(...a);
      if (r && typeof r.then === 'function') r.then(() => after(...a)); else after(...a);
      return r;
    };
  };
  wrap('setNotes', (n, s) => mt.chord(n, s, sounding()));
  wrap('start', () => mt.chord(engine.notes, true, sounding()));
  wrap('resume', () => mt.chord(engine.notes, true, sounding()));
  wrap('stop', () => mt.chord(null, false, false));
  wrap('pause', () => mt.chord(null, false, false));
  const refreshNotes = () => mt.chord(engine.notes, true, sounding());

  // ---- Tracking ----
  const hands = new HandState((name, phase) => {
    mt.trigger(`${name}!`, phase);
    if (phase === 'on') flashRows(`${name}!`);
  });
  let head = null; // latest head values (0…1)
  let lastHands = []; // for drawing
  let handMsg = '';

  const getValue = (id) => {
    if (id.startsWith('head.')) return head ? head[id.slice(5)] : null;
    return hands.value(id);
  };

  function applyTracking() {
    const mode = cfg.tracking;
    const active = cfg.on || viewOpen;
    const wantHands = active && mode !== 'head';
    tracker.wantFace = !(cfg.on && mode === 'hands');
    tracker.wantHands = wantHands;
    if (!tracker.wantFace) head = null;
    if (!wantHands) { hands.clear(); lastHands = []; }
    if (wantHands && !tracker.handLandmarker) {
      handMsg = 'Loading hand tracking…';
      renderTrackStatus();
      tracker.ensureHands().then((ok) => {
        handMsg = ok ? '' : 'Hand tracking couldn’t load — it needs the internet the first time.';
        renderTrackStatus();
      });
    }
    renderTrackStatus();
  }

  tracker.onHands = (res, now) => {
    const v = tracker.video;
    const aspect = v && v.videoHeight ? v.videoWidth / v.videoHeight : 4 / 3;
    const marks = res?.landmarks || [];
    const labels = res?.handedness || res?.handednesses || [];
    const list = marks.map((lm, i) => ({ lm, side: sideOf(labels[i]?.[0]?.categoryName, cfg.swapHands), f: handFeatures(lm, aspect) }));
    // Two hands both called the same side: go by where they are in the picture.
    if (list.length === 2 && list[0].side === list[1].side) {
      const [a, b] = list[0].f.x > list[1].f.x ? [list[0], list[1]] : [list[1], list[0]];
      a.side = cfg.swapHands ? 'L' : 'R';
      b.side = cfg.swapHands ? 'R' : 'L';
    }
    lastHands = list;
    hands.update(list, now);
    mt.update(getValue);
  };

  /** Head values from the tracker's signals (null = no face). */
  function headSignals(sig) {
    if (!sig || sig.leveling) { head = null; return; }
    const bi = (x) => 0.5 + Math.max(-1, Math.min(1, x)) / 2;
    head = { tilt: bi(sig.tilt / 35), nod: bi(sig.nod / 1.5), turn: bi(sig.turn / 1.5) };
    mt.update(getValue);
  }

  /** A head gesture. Returns true when a mapping used it. */
  function gesture(g) {
    const src = `g.${g}`;
    const used = cfg.on && cfg.rows.some((r) => r.on && r.src === src);
    if (used) { mt.trigger(src, 'tap'); flashRows(src); }
    return used;
  }

  // ---- Output ----
  async function refreshOutputs(openSaved) {
    const sel = $('midiOut');
    if (!out.supported) {
      sel.innerHTML = '<option value="">No MIDI here</option>';
      sel.disabled = true;
      renderStatus();
      return;
    }
    const ports = await out.list();
    listed = true;
    const opts = ['<option value="">— Choose an output —</option>', ...ports.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}${p.via === 'bluetooth' ? ' (Bluetooth)' : p.via === 'usb' ? ' (USB)' : ''}</option>`)];
    sel.innerHTML = opts.join('');
    const known = ports.some((p) => p.id === cfg.out);
    sel.value = known ? cfg.out : '';
    if (openSaved && known && out.id !== cfg.out) await out.open(cfg.out);
    if (!known && out.ready && out.id && !ports.some((p) => p.id === out.id)) out.close();
    renderStatus(ports.length);
  }
  out.onChange = () => refreshOutputs(true);

  function renderStatus(count) {
    let msg;
    if (!out.supported) msg = /iPhone|iPad/.test(navigator.userAgent) ? 'MIDI on iPhone and iPad comes in a later version.'
      : /Safari/.test(navigator.userAgent) && !/Chrome|Edg|Android/.test(navigator.userAgent) ? 'Safari has no MIDI. On a computer use Chrome or Edge.'
      : 'MIDI isn’t available here. On a computer use Chrome or Edge; on Android use the Drone Tilt app.';
    else if (out.error) msg = out.error;
    else if (out.ready) msg = `Connected: ${out.name}${cfg.on ? '' : ' — switch on Send MIDI to start.'}`;
    else if (listed && count === 0) msg = 'No MIDI outputs found. Connect a device (see Connecting below) and tap ↻.';
    else msg = 'Choose where the MIDI goes.';
    $('midiStatus').textContent = msg;
  }

  function renderTrackStatus() {
    const camOn = cameraOn();
    $('midiCam').textContent = camOn ? 'Camera off' : 'Camera on';
    const msg = cfg.tracking === 'head' ? '' : handMsg;
    let t = !camOn ? 'Camera off — tap Camera on' : msg || (cfg.tracking === 'head' ? 'Head' : cfg.tracking === 'hands' ? 'Hands' : 'Head + hands');
    if (camOn && !msg && cfg.tracking !== 'head') {
      const r = hands.h.R ? 'R' : '', l = hands.h.L ? 'L' : '';
      t += r || l ? ` · ${[l && 'left hand', r && 'right hand'].filter(Boolean).join(' + ')}` : ' · show a hand';
    }
    $('midiTrackStatus').textContent = t;
  }

  // ---- Mapping rows ----
  const chOptions = (sel) => Array.from({ length: 16 }, (_, i) => `<option value="${i + 1}"${i + 1 === sel ? ' selected' : ''}>${i + 1}</option>`).join('');
  const srcOptions = (sel) =>
    `<optgroup label="Movements (continuous)">${CONT_SOURCES.map((s) => `<option value="${s.id}"${s.id === sel ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</optgroup>` +
    `<optgroup label="Gestures (switches)">${TRIG_SOURCES.map((s) => `<option value="${s.id}"${s.id === sel ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</optgroup>`;
  const kindOptions = (r) => (isCont(r.src) ? CONT_KINDS : TRIG_KINDS).map((k) => `<option value="${k.id}"${k.id === r.kind ? ' selected' : ''}>${esc(k.name)}</option>`).join('');

  function numLabel(r) {
    if (r.kind.startsWith('note')) return `Note <small>${noteLabel(r.num)}</small>`;
    if (r.kind === 'pc') return 'Program';
    return 'CC #';
  }

  function rowHtml(r, i) {
    const cont = isCont(r.src);
    const appKind = r.kind.startsWith('app:');
    const transport = ['start', 'stop', 'startStop'].includes(r.kind);
    const num = kindNeedsNum(r) ? `<label>${numLabel(r)}<input type="number" data-f="num" min="${r.kind === 'pc' ? 1 : 0}" max="${r.kind === 'pc' ? 128 : 127}" value="${r.kind === 'pc' ? r.num + 1 : r.num}"></label>` : '';
    const ch = appKind || transport ? '' : `<label>Ch<select data-f="ch">${chOptions(r.ch)}</select></label>`;
    const range = cont && r.kind !== 'pb'
      ? `<label>Low<input type="number" data-f="min" min="0" max="127" value="${r.min}"></label><label>High<input type="number" data-f="max" min="0" max="127" value="${r.max}"></label>`
      : ['cc', 'ccToggle'].includes(r.kind) ? `<label>Off<input type="number" data-f="min" min="0" max="127" value="${r.min}"></label><label>On<input type="number" data-f="max" min="0" max="127" value="${r.max}"></label>`
      : ['note', 'noteToggle'].includes(r.kind) ? `<label>Velocity<input type="number" data-f="max" min="1" max="127" value="${r.max}"></label>` : '';
    const inv = cont ? `<label class="mm-chk"><input type="checkbox" data-f="invert"${r.invert ? ' checked' : ''}> Reverse</label>` : '';
    const meter = cont ? `<span class="mm-meter"><i></i></span>` : '';
    return `<div class="midi-map${r.on ? '' : ' off'}" data-i="${i}">
      <div class="mm-top"><input type="checkbox" data-f="on"${r.on ? ' checked' : ''} aria-label="Mapping on"><select data-f="src" aria-label="From">${srcOptions(r.src)}</select><span class="mm-arrow">→</span><select data-f="kind" aria-label="Sends">${kindOptions(r)}</select></div>
      <div class="mm-body">${ch}${num}${range}${inv}${cont ? '<span class="mm-val"></span>' : ''}
        <span class="mm-actions">${appKind ? '' : '<button class="pill-btn" data-a="send">Send</button>'}<button class="pill-btn" data-a="del" aria-label="Remove">✕</button></span>${meter}</div>
    </div>`;
  }

  function renderRows() {
    $('midiRows').innerHTML = cfg.rows.length ? cfg.rows.map(rowHtml).join('') : '<p class="hint">No mappings. Load a preset or add one below.</p>';
    rowEls = [...$('midiRows').querySelectorAll('.midi-map')];
  }
  let rowEls = [];

  function flashRows(src) {
    if (!viewOpen) return;
    cfg.rows.forEach((r, i) => {
      if (r.src !== src || !rowEls[i]) return;
      rowEls[i].classList.add('fired');
      setTimeout(() => rowEls[i]?.classList.remove('fired'), 350);
    });
  }

  $('midiRows').addEventListener('change', (e) => {
    const el = e.target.closest('[data-f]');
    const card = e.target.closest('.midi-map');
    if (!el || !card) return;
    const r = cfg.rows[Number(card.dataset.i)];
    const f = el.dataset.f;
    if (f === 'on' || f === 'invert') r[f] = el.checked;
    else if (f === 'src') {
      const wasCont = isCont(r.src);
      r.src = el.value;
      if (isCont(r.src) !== wasCont) { r.kind = 'cc'; r.min = 0; r.max = 127; }
    } else if (f === 'kind') {
      r.kind = el.value;
      if (r.kind.startsWith('note') && r.num < 24) r.num = 60;
    } else {
      let v = Math.round(Number(el.value) || 0);
      if (f === 'ch') v = Math.max(1, Math.min(16, v));
      else if (f === 'num' && r.kind === 'pc') v = Math.max(1, Math.min(128, v)) - 1;
      else v = Math.max(0, Math.min(127, v));
      r[f] = v;
    }
    save();
    renderRows();
  });
  $('midiRows').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-a]');
    const card = e.target.closest('.midi-map');
    if (!b || !card) return;
    const i = Number(card.dataset.i);
    if (b.dataset.a === 'del') { cfg.rows.splice(i, 1); save(); renderRows(); return; }
    if (!out.ready) { $('midiStatus').textContent = 'Choose an output first, then tap Send.'; return; }
    mt.learn(cfg.rows[i]);
  });
  const addRow = (src, kind, num) => { cfg.rows.push({ src, kind, num, ch: 1, min: 0, max: 127, invert: false, on: true }); save(); renderRows(); };
  $('midiAddCont').addEventListener('click', () => addRow('R.y', 'cc', Math.min(119, 20 + cfg.rows.length)));
  $('midiAddTrig').addEventListener('click', () => addRow('R.pinch!', 'cc', Math.min(119, 80 + cfg.rows.length)));

  // ---- Presets ----
  $('midiPreset').innerHTML = PRESETS.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('');
  const showAbout = () => { $('midiPresetAbout').textContent = PRESETS.find((p) => p.id === $('midiPreset').value)?.about || ''; };
  $('midiPreset').addEventListener('change', showAbout);
  $('midiLoadPreset').addEventListener('click', () => {
    const p = PRESETS.find((x) => x.id === $('midiPreset').value);
    if (!p) return;
    mt.panic();
    cfg.preset = p.id;
    cfg.rows = p.rows.map((r) => ({ ...r }));
    cfg.notes.on = p.notes;
    save();
    renderAll();
    refreshNotes();
  });

  // ---- Controls ----
  $('midiOn').addEventListener('change', async (e) => {
    if (!e.target.checked) { mt.panic(); }
    cfg.on = e.target.checked;
    save();
    if (cfg.on && !listed) await refreshOutputs(true);
    applyTracking();
    renderStatus();
    refreshNotes();
  });
  $('midiOut').addEventListener('change', async (e) => {
    mt.allChordOff();
    cfg.out = e.target.value;
    save();
    $('midiStatus').textContent = cfg.out ? 'Connecting…' : '';
    if (cfg.out) await out.open(cfg.out); else out.close();
    renderStatus();
    refreshNotes();
  });
  $('midiRefresh').addEventListener('click', () => { out.error = ''; refreshOutputs(true); });
  $('midiTrack').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-v]');
    if (!b) return;
    cfg.tracking = b.dataset.v;
    save();
    renderSeg();
    applyTracking();
  });
  $('midiCam').addEventListener('click', async () => { await toggleCamera(); setTimeout(renderTrackStatus, 50); });
  $('midiDrone').addEventListener('change', (e) => { cfg.droneSound = e.target.checked; engine.setDroneMuted(!cfg.droneSound); save(); });
  $('midiSwap').addEventListener('change', (e) => { cfg.swapHands = e.target.checked; hands.clear(); save(); });
  $('midiNotesOn').addEventListener('change', (e) => { cfg.notes.on = e.target.checked; save(); refreshNotes(); });
  $('midiNotesCh').innerHTML = chOptions(cfg.notes.ch);
  $('midiNotesCh').addEventListener('change', (e) => { cfg.notes.ch = Number(e.target.value); save(); refreshNotes(); });
  $('midiNotesOct').addEventListener('change', (e) => { mt.allChordOff(); cfg.notes.octave = Number(e.target.value); save(); refreshNotes(); });
  $('midiVel').addEventListener('input', (e) => { cfg.notes.vel = Number(e.target.value); $('midiVelOut').textContent = cfg.notes.vel; save(); });
  $('midiRestrike').addEventListener('change', (e) => { cfg.notes.restrike = e.target.checked; save(); });
  $('midiPanic').addEventListener('click', () => mt.panic());
  $('midiHelp').innerHTML = HELP_HTML;

  function renderSeg() {
    $('midiTrack').querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.v === cfg.tracking)));
  }

  function renderAll() {
    $('midiOn').checked = cfg.on;
    $('midiDrone').checked = cfg.droneSound;
    $('midiSwap').checked = cfg.swapHands;
    $('midiNotesOn').checked = cfg.notes.on;
    $('midiNotesCh').value = String(cfg.notes.ch);
    $('midiNotesOct').value = String(cfg.notes.octave || 0);
    $('midiVel').value = cfg.notes.vel;
    $('midiVelOut').textContent = cfg.notes.vel;
    $('midiRestrike').checked = cfg.notes.restrike;
    $('midiPreset').value = cfg.preset || 'synth';
    showAbout();
    renderSeg();
    renderRows();
    renderStatus();
    renderTrackStatus();
    $('midiLog').innerHTML = log.map((l) => `<li>${esc(l)}</li>`).join('') || '<li>Nothing sent yet.</li>';
  }

  // ---- Preview: the camera picture (mirrored) with hands and the head's position ----
  let raf = 0;
  function draw() {
    raf = 0;
    if (!viewOpen) return;
    const c = $('midiPreview');
    const ctx = c.getContext('2d');
    const W = c.width, H = c.height;
    ctx.fillStyle = '#040405';
    ctx.fillRect(0, 0, W, H);
    const v = tracker.video;
    if (cameraOn() && v && v.readyState >= 2) {
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.filter = 'grayscale(1)';
      ctx.translate(W, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(v, 0, 0, W, H);
      ctx.restore();
    }
    for (const h of lastHands) {
      if (!hands.h[h.side]) continue;
      const col = h.side === 'R' ? '#5be3a8' : '#ff6a1f';
      const P = (p) => [(1 - p.x) * W, p.y * H];
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (const [a, b] of HAND_LINKS) { const [x1, y1] = P(h.lm[a]); const [x2, y2] = P(h.lm[b]); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); }
      ctx.stroke();
      const s = hands.h[h.side];
      ctx.fillStyle = col;
      for (const i of [4, 8]) { const [x, y] = P(h.lm[i]); ctx.beginPath(); ctx.arc(x, y, s.ev.pinch ? 6 : 3.5, 0, 7); ctx.fill(); }
      const [wx, wy] = P(h.lm[0]);
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.fillText(`${h.side === 'R' ? 'Right' : 'Left'}${s.ev.pinch ? ' · pinch' : s.ev.fist ? ' · fist' : s.ev.palm ? ' · open' : ''}`, wx - 24, Math.min(H - 6, wy + 22));
    }
    if (head) {
      const x = W / 2 + (head.turn - 0.5) * W * 0.8, y = H / 2 - (head.nod - 0.5) * H * 0.8;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(((head.tilt - 0.5) * 70 * Math.PI) / 180);
      ctx.strokeStyle = '#ece8e1';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(22, 0); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 5, 0, 7); ctx.fillStyle = '#ece8e1'; ctx.fill();
      ctx.restore();
    }
    // Meters for the continuous mappings
    cfg.rows.forEach((r, i) => {
      const el = rowEls[i];
      if (!el || !isCont(r.src)) return;
      const v = mt.values[r.src];
      const bar = el.querySelector('.mm-meter i');
      const val = el.querySelector('.mm-val');
      if (v == null) { if (val) val.textContent = '–'; return; }
      const x = r.invert ? 1 - v : v;
      if (bar) bar.style.width = `${Math.round(x * 100)}%`;
      if (val) val.textContent = r.kind === 'pb' ? String(Math.round(x * 16383) - 8192) : String(Math.round(r.min + (r.max - r.min) * x));
    });
    if (Math.random() < 0.1) renderTrackStatus();
    raf = requestAnimationFrame(draw);
  }

  function onTab(tab) {
    const was = viewOpen;
    viewOpen = tab === 'midi';
    if (viewOpen && !was) {
      renderAll();
      if (!listed) refreshOutputs(true);
      if (!raf) raf = requestAnimationFrame(draw);
    }
    applyTracking();
  }

  // ---- Boot ----
  engine.setDroneMuted(!cfg.droneSound);
  if (cfg.on) refreshOutputs(true).then(() => applyTracking());
  else applyTracking();
  renderAll();

  return { gesture, headSignals, onTab, mt, out, cfg, hands, renderTrackStatus };
}

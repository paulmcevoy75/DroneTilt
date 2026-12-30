import { KeepAwake } from '@capacitor-community/keep-awake';
// Fonts travel with the app, so it looks right offline too.
import '@fontsource/inter-tight/latin-400.css';
import '@fontsource/inter-tight/latin-500.css';
import '@fontsource/inter-tight/latin-600.css';
import '@fontsource/inter-tight/latin-ext-400.css';
import '@fontsource/inter-tight/latin-ext-600.css';
import '@fontsource/jetbrains-mono/latin-400.css';
import '@fontsource/jetbrains-mono/latin-700.css';
import {
  QUALITIES, QUALITY_GROUPS, MIN_CHORDS, MAX_CHORDS, setMaxChords, TEMPLATES,
  qualityButtonLabel, rootButtonLabel, noteName, parseProgression
} from './chords.js';
import { SCALES, SCALE_GROUPS } from './scales.js';
import { stepType, stepLabel, stepShortText, transposeStep } from './steps.js';
import { voiceLead, midiName, wanderVoicing, voiceFrom } from './voicing.js';
import { randomChord } from './randomchords.js';
import { saveUserSound, removeUserSound, listUserSounds } from './usersounds.js';
import { DroneEngine, PRESETS, GROUPS, presetById } from './audio.js';
import { AMBIENCES } from './ambience.js';
import { prepareNotes } from './synth.js';
import { Visuals } from './visuals.js';
import { HeadTracker, GESTURES, describeError } from './headtracker.js';
import { importIReal } from './ireal.js';
import { quickGuide, MANUAL } from './manual.js';
import { allSongs, putSong, putSongs, deleteSong, migrateOldSongs } from './songsdb.js';
import { STARTER_SONGS } from './starters.js';
import { renderStaff } from './staff.js';
import { setupMidi } from './miditilt-ui.js';

const LITE = import.meta.env.VITE_EDITION === 'lite';
// The free web edition (for paulmcevoyguitars.com): 10 sounds, songs up to 12 chords, no iReal Pro import.
const WEB = import.meta.env.VITE_EDITION === 'web';
const WEB_SOUNDS = ['aurora', 'spacey', 'glass', 'reed', 'piano', 'strings', 'tanpura', 'choir', 'bowls', 'junkyard'];
const NO_IREAL = LITE || WEB;
// Tip card: web edition only (the Play Store app may not link to outside payments).
let tip = null;
if (WEB) import('./tip.js').then((m) => {
  tip = m.setupTip({ appName: 'Drone Tilt Web', isPlaying: () => engine.playing || engine.starting });
  // The quiet permanent "Support" line in About.
  const row = document.createElement('p');
  row.id = 'supportRow';
  row.innerHTML = `<a id="supportLink" href="${m.tipLink()}" target="_blank" rel="noopener">Support Drone Tilt Web</a> <span class="hint">— a tip through PayPal, if it helps your playing</span>`;
  $('editionNote').after(row);
});
const VERSION = '3.15';
const $ = (id) => document.getElementById(id);
const STORE_KEY = 'drone-tilt-v2';
const SONGS_KEY = 'drone-tilt-songs';
if (LITE) setMaxChords(5);
if (WEB) setMaxChords(12);
const maxSteps = () => MAX_CHORDS;
const AVAILABLE = LITE ? PRESETS.filter((p) => p.id === 'junkyard') : WEB ? PRESETS.filter((p) => WEB_SOUNDS.includes(p.id)) : PRESETS;

const ACTIONS = [
  { id: 'next', name: 'Next chord' },
  { id: 'prev', name: 'Previous chord' },
  { id: 'pause', name: 'Pause / proceed to next chord' },
  { id: 'fadeout', name: 'Fade out (next start at chord 1)' }
];

// ---------- State ----------
const uid = () => Math.random().toString(36).slice(2, 10);
const newSong = (steps) => ({ id: uid(), title: 'Untitled', composer: '', style: '', key: '', source: 'mine', steps });

const defaults = {
  song: newSong(parseProgression('Cmaj9 Am9 Fmaj9#11 G13sus4').chords),
  selected: 0,
  presetId: LITE ? 'junkyard' : 'aurora',
  favorites: ['aurora', 'piano', 'choir', 'junkyard'],
  volume: 0.75, glide: 0.9, reverb: 0.4, blend: 4.5,
  tone: 0, subMode: 0, light: true,
  ambience: 'off', ambVolume: 0.25, ambPause: false, ambFavs: ['wind', 'ocean', 'numbers', 'night'],
  gestures: { next: 'nodForward', prev: 'nodBack', pause: 'tiltRight', fadeout: 'tiltLeftHold' },
  turnVolume: true, turnSpeed: 6, nodAmount: 0.9, tiltDeg: 14, tiltHold: 1.8, hold: 1.2, fadeLen: 9,
  loop: true, advanced: false, wander: 4, zonesOff: { nodBack: true }, showNext: true, levelLock: false, lockedRef: null, lists: { Favourites: [] }, recent: [],
  mode: 'song', far: 0.4, colours: 'jazz', tapMode: 'edit'
};

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY));
    if (s && s.song && Array.isArray(s.song.steps)) return { ...defaults, ...s, gestures: { ...defaults.gestures, ...s.gestures } };
    // Bring over chords from version 1.
    const old = JSON.parse(localStorage.getItem('drone-tilt-v1'));
    if (old && Array.isArray(old.chords) && old.chords.length >= 2) {
      return { ...defaults, song: newSong(old.chords.map((c) => ({ ...c, type: 'chord' }))) };
    }
  } catch {}
  return structuredClone(defaults);
}
const state = load();
// Version 2.4: pause is a plain tilt right (not a quick one).
if (state.gestures.pause === 'tiltRightQuick') state.gestures.pause = 'tiltRight';
if (state.presetId === 'subbass') state.presetId = 'analog'; // Sub Octave Bass was removed in 3.3
// 3.4: every head movement starts switched on again (an X could be hit by accident), and
// nod forward can no longer be switched off.
try { if (localStorage.getItem('drone-tilt-zones34') !== '1') { state.zonesOff = {}; localStorage.setItem('drone-tilt-zones34', '1'); } } catch {}
if (state.zonesOff) delete state.zonesOff.nodForward;
// 3.5: nod back (previous chord) starts switched off, a nod needs about 18°, and the octave bass is gone.
try {
  if (localStorage.getItem('drone-tilt-35') !== '1') {
    state.zonesOff = { ...(state.zonesOff || {}), nodBack: true };
    state.nodAmount = 0.9;
    localStorage.setItem('drone-tilt-35', '1');
  }
} catch {}
state.subMode = 0;
// 3.13: the ambience starts at 25% (it was 50%, too loud under the drone).
try {
  if (localStorage.getItem('drone-tilt-amb25') !== '1') {
    if (state.ambVolume == null || state.ambVolume >= 0.45) state.ambVolume = 0.25;
    localStorage.setItem('drone-tilt-amb25', '1');
  }
} catch {}
state.ambience = 'off'; // ambience always starts off — turn it on when you want it
if (state.tiltHold === 1.3) state.tiltHold = 1.8; // "long" tilt
// Version 3.0: "next sound" and triple blink are gone.
delete state.gestures.nextSound;
for (const k of Object.keys(state.gestures)) if (state.gestures[k] === 'tripleBlink') state.gestures[k] = 'none';
if (LITE) {
  state.presetId = 'junkyard';
  state.song.steps = state.song.steps.slice(0, 5);
}
if (WEB) {
  if (!WEB_SOUNDS.includes(state.presetId)) state.presetId = 'aurora';
  state.song.steps = state.song.steps.slice(0, 12);
}
const save = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch {} };

let songs = [];
const songsReady = migrateOldSongs(SONGS_KEY).then(allSongs).then(async (all) => {
  songs = all;
  // The songs that come with the app, added once (deleting them is fine; they won't return).
  if (!localStorage.getItem('drone-tilt-starters')) {
    const add = STARTER_SONGS.map((x) => ({ id: uid(), title: x.title, composer: 'Drone Tilt', style: x.style, key: '', source: 'mine', steps: structuredClone(x.steps), updated: Date.now() }));
    songs.push(...add);
    await putSongs(add);
    try { localStorage.setItem('drone-tilt-starters', '1'); } catch {}
  }
}).catch(() => {});

const steps = () => state.song.steps;
// Muted steps stay in the chart but are skipped when playing.
const active = () => { const a = steps().filter((x) => !x.muted); return a.length >= MIN_CHORDS ? a : steps(); };
let voicings = [];
let current = 0;
let liveVoicing = null; // current voicing, including any wandering
const staffItems = []; // the last 20 chords played (4 shown on the staff; all of them in Save chords)
let nextWanderAt = 0;

// ---------- Engine ----------
const engine = new DroneEngine();
engine.preset = presetById(state.presetId);
Object.assign(engine, { volume: state.volume, glide: state.glide, reverbMix: state.reverb, light: state.light, crossfade: state.blend, subMode: state.subMode, tone: state.tone });

const notesOf = (v) => (v ? [v.bass, ...v.upper] : null);

function recompute() {
  voicings = voiceLead(active(), state.loop);
  if (current >= voicings.length) current = 0;
  if (!isRandom()) {
    liveVoicing = voicings[current];
    engine.setNotes(notesOf(liveVoicing), false);
  }
  save();
  renderChordsView();
  renderPlay(false);
  warmUp();
}

// ---------- Preparing piano / guitar notes ahead of time ----------
let warmTimer;
function warmUp() {
  clearTimeout(warmTimer);
  // Wait a moment so quick edits don't restart the work every time.
  warmTimer = setTimeout(() => {
    const p = presetById(state.presetId);
    if (!p.kind) return prepareNotes(p, []);
    let midis = [];
    if (isRandom()) for (let m = 33; m <= 81; m++) midis.push(m); // any chord could come next
    else for (const v of voicings) midis.push(v.bass, ...v.upper);
    // Only mention it when preparing takes a noticeable moment (and then say when it's done).
    const t0 = performance.now();
    let shown = false;
    prepareNotes(p, midis, (done, total) => {
      if (!total) return;
      if (done < total) {
        if (performance.now() - t0 > 900) { shown = true; flashReadout(`Preparing ${p.name} notes… ${done} of ${total}`, 3000); }
      } else if (shown) flashReadout(`${p.name} is ready`, 1500);
    });
  }, 400);
}

// ---------- The last four chords on a staff ----------
function recordStaff(step, changed) {
  const v = isRandom() ? rand.cur?.voicing : liveVoicing;
  if (!v) return;
  const label = stepShortText(step);
  const key = label + '|' + v.bass + '|' + v.upper.join(',');
  const last = staffItems[staffItems.length - 1];
  if (last && last.key === key) return;
  // Only real chord changes add a column; edits just redraw the latest one.
  const item = { key, label, bass: v.bass, upper: [...v.upper], flats: /♭/.test(label) || /^F(?!♯)/.test(label) };
  // Chords and scales spell their notes from the root's letter (e.g. B♭ in C7).
  const main = stepLabel(step).main;
  if (stepType(step) !== 'notes' && /^[A-G]/.test(main)) item.root = { pc: step.root, letter: 'CDEFGAB'.indexOf(main[0]) };
  if (changed || !last) staffItems.push(item); else staffItems[staffItems.length - 1] = item;
  if (staffItems.length > 20) staffItems.shift(); // the PDF holds up to 20
  if (state.showStaff && !$('staffWrap').hidden) renderStaff($('staff'), staffItems, { count: staffCount() });
}
// The staff fills its column and shows as many of the latest chords as fit at a comfortable size.
function staffCount() {
  const w = $('staffWrap').clientWidth - 16;
  if (w <= 0) return 4;
  const h = Math.max(110, Math.min(170, window.innerHeight * 0.22)); // target height in pixels
  const viewW = (196 * w) / h; // staff drawing units across at that height
  return Math.max(2, Math.min(20, Math.floor((viewW - 46) / 64)));
}
if (window.ResizeObserver) {
  let lastCount = 0;
  new ResizeObserver(() => {
    const c = staffCount();
    if (state.showStaff && c !== lastCount) { lastCount = c; renderStaff($('staff'), staffItems, { count: c }); }
  }).observe($('staffWrap'));
}
function applyStaff() {
  if (!WEB) state.showStaff = false; // the phone app has no on-screen staff, only Save chords
  $('showChords').checked = !!state.showStaff;
  $('staffWrap').hidden = !state.showStaff;
  document.body.classList.toggle('with-staff', !!state.showStaff);
  if (state.showStaff) renderStaff($('staff'), staffItems, { count: staffCount() });
}

// ---------- Random chords ----------
const rand = { cur: null, next: null, history: [], future: [] }; // each: { step, voicing }; future = chords to come back to after going back
const recentSteps = () => [...rand.history.map((h) => h.step), rand.cur?.step].filter(Boolean).slice(-4);
function makeNext() {
  const step = randomChord(rand.cur.step, state.far, recentSteps(), { colours: state.colours });
  rand.next = { step, voicing: voiceFrom(rand.cur.voicing, step) };
  rand.future = []; // a newly picked next chord replaces any remembered way forward
}
function startRandom() {
  const first = rand.cur?.step || (active()[current] && stepType(active()[current]) === 'chord' ? active()[current] : randomChord(null, 0, [], { colours: state.colours }));
  rand.cur = { step: first, voicing: voiceFrom(liveVoicing, first) };
  rand.history = [];
  makeNext();
  liveVoicing = rand.cur.voicing;
  engine.setNotes(notesOf(liveVoicing), true);
  engine.prefetch(notesOf(rand.next.voicing));
  warmUp();
}
function randomStep(dir) {
  // Going back and then forward again replays the same chords until you reach the newest
  // one; only then are new chords picked.
  if (dir > 0) {
    rand.history.push(rand.cur);
    if (rand.history.length > 40) rand.history.shift();
    if (rand.future.length) {
      const again = rand.future.pop();
      rand.cur = { step: again.step, voicing: voiceFrom(liveVoicing, again.step) };
      if (rand.future.length) {
        const top = rand.future[rand.future.length - 1];
        rand.next = { step: top.step, voicing: voiceFrom(rand.cur.voicing, top.step) };
      } else makeNext();
    } else {
      rand.cur = { step: rand.next.step, voicing: voiceFrom(liveVoicing, rand.next.step) };
      makeNext();
    }
  } else {
    if (!rand.history.length) return;
    const keep = rand.future;
    keep.push(rand.cur);
    const back = rand.history.pop();
    rand.cur = { step: back.step, voicing: voiceFrom(liveVoicing, back.step) };
    rand.future = keep;
    const top = keep[keep.length - 1];
    rand.next = { step: top.step, voicing: voiceFrom(rand.cur.voicing, top.step) };
  }
  liveVoicing = rand.cur.voicing;
  engine.setNotes(notesOf(liveVoicing), true);
  engine.prefetch(notesOf(rand.next.voicing));
  tracker.lastChange = performance.now();
  try { navigator.vibrate?.(12); } catch {}
  renderPlay(true);
}
const isRandom = () => state.mode === 'random' && !LITE;
const curStep = () => (isRandom() ? rand.cur?.step : active()[current]);

function goTo(index, animate = true) {
  const n = voicings.length;
  if (!n) return;
  index = state.loop ? ((index % n) + n) % n : Math.max(0, Math.min(n - 1, index));
  if (index === current && animate) return;
  current = index;
  liveVoicing = voicings[current];
  nextWanderAt = performance.now() + state.wander * 1000;
  engine.setNotes(notesOf(liveVoicing), true);
  const nxt = voicings[(current + 1) % n];
  engine.prefetch(notesOf(nxt));
  tracker.lastChange = performance.now();
  try { navigator.vibrate?.(12); } catch {}
  renderPlay(animate);
}
const step = (dir) => (isRandom() ? randomStep(dir) : goTo(current + dir));

// Voices wander inside scales and large note sets.
setInterval(() => {
  if (!engine.playing || engine.paused || !state.wander || !liveVoicing) return;
  const s = curStep();
  if (!s || stepType(s) === 'chord') return;
  if (stepType(s) === 'notes' && (s.pcs || []).length <= 4) return;
  if (performance.now() < nextWanderAt) return;
  liveVoicing = wanderVoicing(liveVoicing, s);
  refreshChordView();
  engine.setNotes(notesOf(liveVoicing), false);
  nextWanderAt = performance.now() + state.wander * 1000 * (0.6 + Math.random() * 0.8);
}, 400);

// ---------- Play view ----------
// The chord is as big as the display allows: long names (G♭maj7♯11/D♭) shrink to fit.
function fitChord(el) {
  el.style.fontSize = '';
  const w = el.clientWidth;
  if (!w) return;
  let size = parseFloat(getComputedStyle(el).fontSize);
  for (let k = 0; k < 14 && el.scrollWidth > w + 1 && size > 26; k++) {
    size *= 0.92;
    el.style.fontSize = `${size.toFixed(1)}px`;
  }
}
window.addEventListener('resize', () => fitChord($('chordNow')));
function renderPlay(animate) {
  setTimeout(refreshChordView, 0);
  const s = curStep();
  const lab = s ? stepLabel(s) : { main: '—', sub: '' };
  const el = $('chordNow');
  el.textContent = lab.main;
  fitChord(el);
  $('chordSub').textContent = lab.sub;
  if (animate) { el.classList.remove('changed'); void el.offsetWidth; el.classList.add('changed'); }
  if (s) recordStaff(s, animate);
  document.body.classList.toggle('random-mode', isRandom());
  $('chordsBtn').textContent = isRandom() ? 'Random ›' : 'Song ›';
  $('dTitle').textContent = isRandom() ? '' : (state.song?.title || '');
  if (isRandom()) {
    $('dPos').textContent = '';
    $('nextLabel').textContent = 'Next';
    $('nextChord').textContent = rand.next ? stepShortText(rand.next.step) : '';
    $('chordLine').classList.toggle('no-next', !$('nextChord').textContent);
    // The last chords, ending with the one playing now.
    const shown = rand.history.slice(-5);
    const hist = shown.map((h, i) => `<li style="opacity:${(0.4 + (0.45 * (i + 1)) / Math.max(1, shown.length)).toFixed(2)}">${stepShortText(h.step)}</li>`);
    if (rand.cur) hist.push(`<li class="now">${stepShortText(rand.cur.step)}</li>`);
    $('history').innerHTML = hist.join('<li class="sep">›</li>');
    $('historySheet').innerHTML = $('history').innerHTML || '<li class="empty">—</li>';
    return;
  }
  const n = active().length;
  const nextIdx = state.loop ? (current + 1) % n : current + 1;
  $('nextLabel').textContent = 'Next';
  $('nextChord').textContent = nextIdx < n ? stepShortText(active()[nextIdx]) : '';
  $('dPos').textContent = `${current + 1} / ${n}`;
  $('chordLine').classList.toggle('no-next', !$('nextChord').textContent);
  // A segment for each chord (the lit one is playing); tap one to jump there.
  // Long charts show the counter only.
  $('steps').innerHTML = n > 32 ? '' : active()
    .map((c, i) => `<li><button data-i="${i}" class="${i === current ? 'current' : i < current ? 'past' : ''}" aria-label="Chord ${i + 1}: ${stepShortText(c)}"></button></li>`)
    .join('');
}

$('steps').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-i]');
  if (b) goTo(Number(b.dataset.i));
});
// Tap the display for the next chord (its own buttons do their own thing).
$('stage').addEventListener('click', (e) => { if (!e.target.closest('button, a, input')) step(1); });
$('prevPad').addEventListener('click', () => step(-1));
$('nextPad').addEventListener('click', () => step(1));
$('hudPlay').addEventListener('click', () => toggleDrone());

async function setKeepAwake(on) {
  try { on ? await KeepAwake.keepAwake() : await KeepAwake.allowSleep(); } catch {}
}

function setBadge(text) {
  const b = $('stateBadge');
  b.hidden = !text;
  b.textContent = text || '';
}

function updatePlayButton() {
  const on = engine.playing && !engine.ending;
  document.body.classList.toggle('playing', on);
  document.body.classList.toggle('paused', engine.paused);
  $('hudPlay').classList.toggle('on', on);
  $('hud').classList.toggle('stopped', !on);
  setBadge(engine.ending ? 'Fading out…' : engine.paused ? 'Paused' : '');
}

async function startDrone() {
  clearTimeout(fadeEndTimer); // starting again: an earlier fade-out mustn't jump back to chord 1 later
  engine.setNotes(notesOf(liveVoicing), false);
  perfDb = 0;
  engine.setPerfDb(0);
  if (!(await engine.start())) { updatePlayButton(); return; } // stopped again while starting
  if (!$('immersive').hidden && !immAnalyser) openImmersive(visuals.chordMode);
  await loadUserSounds(true);
  applyAmbience();
  updatePlayButton();
  setKeepAwake(true);
  tip?.playing();
}
function stopDrone(seconds) {
  engine.stop(seconds);
  updatePlayButton();
  if (!tracker.running) setKeepAwake(false);
  tip?.goodMoment();
}
const toggleDrone = () => ((engine.playing || engine.starting) && !engine.ending ? stopDrone() : startDrone());
let fadeEndTimer = null;

// ---------- The tracking box as controls ----------
// Each area of the box can be tapped to do what that head movement does.
const ZONE_GESTURES = {
  nodBack: ['nodBack'],
  nodForward: ['nodForward'],
  tiltLeft: ['tiltLeft', 'tiltLeftQuick', 'tiltLeftHold'],
  tiltRight: ['tiltRight', 'tiltRightQuick', 'tiltRightHold']
};
const zoneOf = (gid) => Object.keys(ZONE_GESTURES).find((z) => ZONE_GESTURES[z].includes(gid));
const actionOfGesture = (gid) => Object.entries(state.gestures).find(([, x]) => x === gid)?.[0];
$('hud').addEventListener('click', (e) => {
  const x = e.target.closest('.zone-x');
  if (x) {
    // The circled X switches that head movement off (and back on).
    const z = x.dataset.x;
    state.zonesOff[z] = !state.zonesOff[z];
    save();
    renderHudLabels();
    flashReadout(state.zonesOff[z] ? 'That head movement is off — the area still works by touch' : 'Head movement back on');
    return;
  }
  const t = e.target.closest('.tap');
  if (!t) return;
  const zone = t.dataset.zone;
  const action = ZONE_GESTURES[zone].map(actionOfGesture).find(Boolean);
  if (!action) return flashReadout('Nothing is set for this area (Settings → Head gestures)');
  runAction(action);
  t.classList.add('pressed');
  setTimeout(() => t.classList.remove('pressed'), 180);
});

// ---------- Gestures ----------
const gestureName = (id) => GESTURES.find((g) => g.id === id)?.name || 'Off';
let perfDb = 0;
let lastSignalAt = 0;
let lastFaceAt = 0;
let lastTypedPlayed = null; // the chords last played from the Play-screen box (web)
let volBeforeTurn = 0, sideHandled = false;
let levelTimer = null; // the 4-second level countdown
let midiUi = null; // miditilt (set up at boot)

function runAction(action) {
  switch (action) {
    case 'next': step(1); break;
    case 'prev': step(-1); break;
    case 'pause':
      if (!engine.playing || engine.ending) { startDrone(); break; }
      if (engine.paused) {
        step(1); // come back on the next chord
        engine.resume();
        perfDb = Math.max(perfDb, -6); // never come back nearly silent
        engine.setPerfDb(perfDb);
      } else engine.pause(state.ambPause);
      updatePlayButton();
      break;
    case 'fadeout':
      if (!engine.playing || engine.ending) {
        // Stopped (or fading): start again from the first chord.
        resetToStart();
        startDrone();
        break;
      }
      {
        engine.fadeOutAndStop(state.fadeLen);
        updatePlayButton();
        clearTimeout(fadeEndTimer);
        fadeEndTimer = setTimeout(() => {
          if (!engine.playing) { resetToStart(); tip?.goodMoment(); } // next time, start from the first chord
          updatePlayButton();
        }, state.fadeLen * 1000 + 900);
      }
      break;
  }
}

function resetToStart() {
  if (isRandom()) {
    rand.cur = null;
    rand.history = [];
    startRandom();
  } else {
    current = 0;
    liveVoicing = voicings[0];
    engine.setNotes(notesOf(liveVoicing), false);
  }
  renderPlay(false);
}

let readoutHoldUntil = 0;
const excursionFired = {}; // the head is still past the line after a nod that counted
const firedUntil = {}; // zone → time its button stays lit after a real gesture
function flashReadout(text, ms = 1600) {
  $('tiltReadout').textContent = text;
  readoutHoldUntil = performance.now() + ms;
}

const tracker = new HeadTracker({
  onStatus: (msg) => ($('camStatus').textContent = msg),
  onGesture: (g) => {
    if (levelTimer) return false; // getting into position for the level: moves don't count
    if (phoneHold) return false; // the phone is moving or the level is being found again
    const midiUsed = midiUi ? midiUi.gesture(g) : false; // miditilt mappings
    const action = Object.entries(state.gestures).find(([, gid]) => gid === g)?.[0];
    if (!action) return midiUsed;
    if (state.zonesOff[zoneOf(g)]) return midiUsed; // switched off with its X
    firedUntil[zoneOf(g)] = performance.now() + 550;
    excursionFired[zoneOf(g)] = true;
    if (action !== 'next' && action !== 'prev') flashReadout(ACTIONS.find((a) => a.id === action).name);
    runAction(action);
  },
  onSignals: (sig) => { updateHud(sig); midiUi?.headSignals(sig); },
  onFace: (pts, face) => drawFace(pts, face)
});

function updateHud(sig) {
  const dot = $('hudDot');
  const hud = $('hud');
  const now = performance.now();
  const dt = Math.min(0.3, (now - (lastSignalAt || now)) / 1000);
  lastSignalAt = now;
  if (sig && !sig.leveling) lastFaceAt = now;
  if (!sig) {
    hud.classList.add('inactive');
    if (!tracker.running) {
      dot.setAttribute('cx', 80); dot.setAttribute('cy', 80);
      $('hudTilt').setAttribute('transform', '');
      $('camStatus').textContent = 'Camera off';
      return;
    }
    // Face out of view: everything holds exactly where it is.
    $('immersive').classList.add('lost');
    $('camStatus').textContent = 'Can’t see you';
    if (now > readoutHoldUntil) $('tiltReadout').textContent = 'Can’t see your face — holding the chord and volume';
    return;
  }
  hud.classList.remove('inactive');
  if (sig.leveling) {
    $('tiltReadout').textContent = phoneHold ? 'Finding your level again — sound held' : 'Hold still — finding your level position…';
    return;
  }
  $('camStatus').textContent = 'Tracking';
  // Dot: left/right = turning, up/down = nodding (dashed lines = the nod needed).
  const x = 80 + (Math.max(-1.4, Math.min(1.4, sig.turn)) / 1.4) * 60;
  // The ball reaches the dashed lines exactly when the nod counts.
  const y = 80 - Math.max(-1.6, Math.min(1.6, sig.nod / state.nodAmount)) * 38;
  dot.setAttribute('cx', x.toFixed(1));
  dot.setAttribute('cy', y.toFixed(1));
  $('hudTilt').setAttribute('transform', `rotate(${Math.max(-40, Math.min(40, sig.tilt)).toFixed(1)} 80 80)`);
  hud.classList.toggle('turnlock', !!sig.turnLock);
  hud.classList.toggle('locked', !!sig.locked);
  hud.classList.toggle('tilting', !!sig.tiltPhase);
  // Green only when the move really did something; a faint outline when the head is past the
  // line but the move can't count yet (just after a change, still settling, or switched off).
  for (const [id, z, past] of [['zoneTop', 'nodBack', sig.nod > state.nodAmount], ['zoneBottom', 'nodForward', sig.nod < -state.nodAmount]]) {
    if (!past) excursionFired[z] = false;
    const lit = now < (firedUntil[z] || 0) || (past && excursionFired[z]);
    $(id).classList.toggle('hot', lit);
    $(id).classList.toggle('near', past && !lit);
  }
  // Tilt sides light up; the fill rises while a long tilt is being held.
  const phase = sig.tiltPhase || 0;
  $('zoneLeft').classList.toggle('hot', phase < 0);
  $('zoneRight').classList.toggle('hot', phase > 0);
  for (const [id, on] of [['fillLeft', phase < 0], ['fillRight', phase > 0]]) {
    $(id).style.width = `${on ? Math.round(Math.abs(phase) * 100) : 0}%`;
  }
  if (!$('immersive').hidden) {
    $('immDot').setAttribute('cx', (100 + (Math.max(-1.4, Math.min(1.4, sig.turn)) / 1.4) * 88).toFixed(1));
    $('immDot').setAttribute('cy', (100 - (Math.max(-2.6, Math.min(2.6, sig.nod / state.nodAmount)) / 2.6) * 70).toFixed(1));
    $('immTilt').setAttribute('transform', `rotate(${Math.max(-40, Math.min(40, sig.tilt)).toFixed(1)} 100 100)`);
    $('immersive').classList.remove('lost');
  }
  const turning = state.turnVolume && Math.abs(sig.turn) > 0.4;
  $('lblTurnL').classList.toggle('on', turning && sig.turn < 0);
  $('lblTurnR').classList.toggle('on', turning && sig.turn > 0);

  // Moving to stand at the side isn't a volume change: put the volume back.
  if (Math.abs(sig.turn) < 0.4 && !sig.sideMoved) volBeforeTurn = perfDb;
  if (sig.sideMoved && !sideHandled) { sideHandled = true; perfDb = volBeforeTurn; engine.setPerfDb(perfDb); }
  if (!sig.sideMoved) sideHandled = false;
  // Head-turn volume: right raises, left lowers, centre holds.
  if (state.turnVolume && !sig.settling && !levelTimer && !phoneHold && engine.playing && !engine.paused && !engine.ending) {
    const dead = 0.4;
    const t = Math.abs(sig.turn) > dead ? sig.turn - Math.sign(sig.turn) * dead : 0;
    if (t) {
      perfDb = Math.max(-24, Math.min(6, perfDb + t * state.turnSpeed * dt));
      engine.setPerfDb(perfDb);
    }
  }
  renderVolume();
  // After the phone moved, head moves come back once the level has been found and held a moment.
  if (phoneHold?.releveledAt && !sig.leveling) {
    phoneHold.okSince = phoneHold.okSince || now;
    if (now - phoneHold.okSince > 500) releasePhoneHold('Level found — head moves are back on');
  }
  if (now > readoutHoldUntil) {
    $('tiltReadout').textContent = phoneHold
      ? (phoneHold.releveledAt ? 'Finding your level again — sound held' : 'Phone moving — sound held')
      : sig.turnLock
      ? 'Turning — volume; chords wait until you face the front'
      : sig.settling
      ? 'Found you — settling…'
      : sig.locked
      ? 'Settling…'
      : sig.tiltPhase && Math.abs(sig.tiltPhase) < 1
      ? `Holding tilt ${sig.tiltPhase > 0 ? 'right' : 'left'}…`
      : sig.sideMoved ? 'You moved to the side — level reset there' : sig.releveled ? 'Level reset to your current position' : hudExtraText || 'Tracking your head';
  }
}

function renderVolume() {
  const frac = (perfDb + 24) / 30; // -24 … +6 dB
  $('volArc').setAttribute('stroke-dasharray', `${(frac * 100).toFixed(1)} 100`);
  $('volText').textContent = `${perfDb > 0 ? '+' : ''}${Math.round(perfDb)} dB`;
  $('volMeter').setAttribute('aria-valuenow', String(Math.round(perfDb)));
  // Full screen: the volume as an arc around the level ring (full circle = loudest).
  $('immVol').setAttribute('stroke-dasharray', `${(frac * 100).toFixed(1)} 100`);
}

// Draw what the tracker sees on the camera circle.
const canvas = $('faceCanvas');
const cctx = canvas.getContext('2d');
function drawFace(pts) {
  const S = canvas.clientWidth * (window.devicePixelRatio || 1);
  if (canvas.width !== S) { canvas.width = S; canvas.height = S; }
  cctx.clearRect(0, 0, S, S);
  if (!pts) return;
  const scale = Math.max(S / pts.w, S / pts.h);
  const ox = (S - pts.w * scale) / 2, oy = (S - pts.h * scale) / 2;
  const P = (p) => [ox + p.x * scale, oy + p.y * scale];
  // A simple lime triangle joining the two eyes and the nose.
  const [a, b, c] = [P(pts.r), P(pts.l), P(pts.nose)];
  cctx.lineJoin = 'round';
  cctx.lineWidth = Math.max(2, S / 55);
  cctx.strokeStyle = '#b6f23a';
  cctx.fillStyle = 'rgba(182, 242, 58, 0.16)';
  cctx.beginPath(); cctx.moveTo(...a); cctx.lineTo(...b); cctx.lineTo(...c); cctx.closePath();
  cctx.fill(); cctx.stroke();
  cctx.fillStyle = '#b6f23a';
  for (const p of [a, b, c]) { cctx.beginPath(); cctx.arc(p[0], p[1], S / 40, 0, 7); cctx.fill(); }
}

// Labels inside the tracking box, built from the gesture settings.
const ACTION_SHORT = { next: 'next chord', prev: 'previous chord', pause: 'pause / proceed', fadeout: 'fade out & end' };
// Even shorter names for the narrow tilt columns.
const ACTION_TINY = { next: 'next chord', prev: 'prev. chord', pause: 'pause/next', fadeout: 'fade & end' };
const actionFor = (gid, tiny) => {
  const a = Object.entries(state.gestures).find(([, x]) => x === gid)?.[0];
  return a ? (tiny ? ACTION_TINY : ACTION_SHORT)[a] : '';
};
let hudExtraText = ''; // e.g. "Open mouth: next chord", shown under the display while tracking
function renderHudLabels() {
  for (const z of Object.keys(ZONE_GESTURES)) {
    document.querySelector(`.tap[data-zone=${z}]`).classList.toggle('off', !!state.zonesOff[z]);
    document.querySelector(`.zone-x[data-x=${z}]`)?.classList.toggle('off', !!state.zonesOff[z]);
  }
  const say = (z, text) => (state.zonesOff[z] ? 'off' : text || 'not used');
  $('lblTop').textContent = say('nodBack', actionFor('nodBack', true));
  $('lblBottom').textContent = say('nodForward', actionFor('nodForward', true));
  for (const side of ['Left', 'Right']) {
    const parts = [
      ['', actionFor(`tilt${side}`, true)],
      ['quick: ', actionFor(`tilt${side}Quick`, true)],
      ['hold: ', actionFor(`tilt${side}Hold`, true)]
    ].filter(([, a]) => a).map(([k, a]) => k + a);
    $(`lbl${side}`).textContent = say(`tilt${side}`, parts.join(' · '));
  }
  $('lblTurnL').textContent = state.turnVolume ? '◀ softer' : '';
  $('lblTurnR').textContent = state.turnVolume ? 'louder ▶' : '';
  const extra = [['mouthOpen', 'Open mouth']]
    .filter(([g]) => actionFor(g)).map(([g, name]) => `${name}: ${actionFor(g)}`);
  hudExtraText = extra.join(' · ');
}

// Tracking stays "wanted" until you turn it off; if it can't start, the app says
// why and keeps trying by itself.
let trackingWanted = false;
let retryTimer = null;
let retryCount = 0;

async function toggleCamera() {
  if (trackingWanted) {
    trackingWanted = false;
    clearTimeout(retryTimer);
    tracker.stop();
    $('camToggle').setAttribute('aria-pressed', 'false');
    $('camToggle').classList.remove('retrying');
    $('camStatus').textContent = 'Camera off';
    $('tiltReadout').textContent = 'Tap the chord, or turn on the camera and use your head';
    if (!engine.playing) setKeepAwake(false);
    return;
  }
  trackingWanted = true;
  retryCount = 0;
  $('camToggle').setAttribute('aria-pressed', 'true');
  setKeepAwake(true);
  startTracking();
}

let trackerStarting = false; // one start at a time (a retry and coming back to the app could overlap)
async function startTracking() {
  clearTimeout(retryTimer);
  if (!trackingWanted || tracker.running || trackerStarting) return;
  trackerStarting = true;
  try {
    applyTrackerSettings();
    const started = await tracker.start($('video'));
    trackerStarting = false;
    if (!started) { if (trackingWanted) startTracking(); return; } // turned off and on again while starting
    if (!trackingWanted) { tracker.stop(); return; }
    retryCount = 0;
    $('camToggle').classList.remove('retrying');
  } catch (err) {
    trackerStarting = false;
    console.warn('Tracking could not start', err);
    tracker.stop();
    if (!trackingWanted) return;
    const why = describeError(err);
    // Permission problems need you to change a setting, so check less often.
    const blocked = why.short === 'Camera blocked';
    const delay = blocked ? 15000 : Math.min(10000, 2000 + retryCount * 2000);
    retryCount++;
    $('camToggle').classList.add('retrying');
    $('camStatus').textContent = `${why.short} — retrying`;
    flashReadout(`Can’t track: ${why.long.replace(/ Tap the camera button to try again\.?/, '')} Trying again in ${Math.round(delay / 1000)} s (tap the camera to stop).`, delay);
    retryTimer = setTimeout(startTracking, delay);
  }
}

$('camToggle').addEventListener('click', toggleCamera);
// Level: press, then you have 4 seconds to get your head where you want it (the phone can be
// off to the side — you don't need to look at it). The lock keeps that level until you set it again.
function cancelLevelCountdown() {
  clearInterval(levelTimer); levelTimer = null;
  $('levelCount').textContent = '';
  $('calibrateBtn').classList.remove('counting');
  $('lockBtn').classList.remove('counting');
}
function startLevelCountdown(lock) {
  if (!tracker.running) return flashReadout('Turn on the camera first (tap the camera button)');
  cancelLevelCountdown();
  let n = 4;
  const btn = lock ? $('lockBtn') : $('calibrateBtn');
  btn.classList.add('counting');
  const tick = () => {
    if (n > 0) {
      $('levelCount').textContent = n;
      flashReadout(`${lock ? 'Level lock' : 'Level'} in ${n}… get your head where you want it`, 1200);
      n--;
      return;
    }
    cancelLevelCountdown();
    if (performance.now() - lastFaceAt > 800) { flashReadout('Couldn’t see your face — level not changed. Try again.', 2500); return; }
    state.levelLock = !!lock;
    tracker.levelLock = state.levelLock;
    tracker.calibrate();
    if (!lock) { state.lockedRef = null; tracker.lockedRef = null; }
    save();
    renderLock();
    flashReadout(lock ? 'Level locked here — it stays until you set it again' : 'Level set — I’m following you from here', 2500);
    $('calibrateBtn').classList.add('done');
    setTimeout(() => $('calibrateBtn').classList.remove('done'), 900);
  };
  tick();
  levelTimer = setInterval(tick, 1000);
}
function renderLock() {
  $('lockBtn').setAttribute('aria-pressed', String(!!state.levelLock));
  $('lockBtn').classList.toggle('on', !!state.levelLock);
}
$('calibrateBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  if (levelTimer) { cancelLevelCountdown(); return flashReadout('Level cancelled'); }
  startLevelCountdown(false);
});
$('lockBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  if (levelTimer) { cancelLevelCountdown(); return flashReadout('Level cancelled'); }
  if (state.levelLock) {
    // Unlock: level follows you again from where you are.
    state.levelLock = false; state.lockedRef = null;
    tracker.levelLock = false; tracker.lockedRef = null;
    save(); renderLock();
    return flashReadout('Level unlocked — it follows your posture again', 2000);
  }
  startLevelCountdown(true);
});
tracker.levelLock = !!state.levelLock;
tracker.lockedRef = state.lockedRef || null;
tracker.onLockedRef = (ref) => { state.lockedRef = ref; save(); };
renderLock();
// The phone moving — turned between upright and sideways, picked up or bumped: the sound holds
// exactly as it is (same chord, same volume) and head moves are ignored until the phone is still
// again and the level has been found again. The phone's motion sensor (gyro) notices the movement
// straight away, before the camera picture has even turned.
let phoneHold = null; // { lastMove, releveledAt, okSince }
const HOLD_STILL_MS = 700; // the phone must be still this long before the level is found again
function holdForPhoneMove() {
  if (state.holdOnMove === false) return;
  const now = performance.now();
  if (!phoneHold) phoneHold = { lastMove: now, releveledAt: 0, okSince: 0 };
  phoneHold.lastMove = now;
  phoneHold.releveledAt = 0; // moved again: level again once it's still
  phoneHold.okSince = 0;
}
function releasePhoneHold(text) {
  phoneHold = null;
  tracker.lastChange = performance.now(); // a short pause before head moves count again
  if (text) flashReadout(text, 1800);
}
setInterval(() => {
  if (!phoneHold) return;
  const now = performance.now();
  if (now - phoneHold.lastMove < HOLD_STILL_MS) return;
  if (!tracker.running) return releasePhoneHold();
  if (!phoneHold.releveledAt) { phoneHold.releveledAt = now; tracker.relevel(); return; }
  // Couldn't see a face for a while after the move: let head moves work again anyway.
  if (now - phoneHold.releveledAt > 6000) releasePhoneHold('Level not found — head moves are back on; press Level if needed');
}, 150);
function onRotate() {
  holdForPhoneMove();
  setTimeout(() => fitChord($('chordNow')), 400);
}
screen.orientation?.addEventListener?.('change', onRotate);
window.addEventListener('orientationchange', onRotate);
matchMedia('(orientation: portrait)').addEventListener?.('change', onRotate);
window.addEventListener('devicemotion', (e) => {
  const r = e.rotationRate;
  if (!r) return;
  const rate = Math.hypot(r.alpha || 0, r.beta || 0, r.gamma || 0); // degrees per second
  if (rate > 60) holdForPhoneMove(); // a real turn or bump, not a hand's small shake
  else if (phoneHold && rate > 15) phoneHold.lastMove = performance.now(); // still settling
}, { passive: true });

function applyTrackerSettings() {
  tracker.tiltDeg = state.tiltDeg;
  tracker.nodAmount = state.nodAmount;
  tracker.holdMs = state.hold * 1000;
  tracker.tiltHoldMs = state.tiltHold * 1000;
  const used = Object.values(state.gestures);
  tracker.wantBlinks = false;
  tracker.turnLock = state.turnVolume; // turning for volume holds chord changes
  tracker.wantMouth = used.includes('mouthOpen');
}

// ---------- Sound wheel ----------
function renderWheel(center = true) {
  const wheel = $('wheel');
  let html = '<div class="wheel-pad"></div>';
  for (const g of GROUPS) {
    const list = AVAILABLE.filter((p) => p.group === g);
    if (!list.length) continue;
    html += `<div class="wheel-group">${g}</div>`;
    html += list.map((p) => `<button class="wheel-item" role="option" data-id="${p.id}" aria-selected="${p.id === state.presetId}">
      <span class="swatch" style="background:${p.hue}"></span><span class="wn">${p.name}</span></button>`).join('');
  }
  wheel.innerHTML = html + '<div class="wheel-pad"></div>';
  if (center) centerWheel(false);
}
// With a mouse (computers), the sounds are a plain list: scroll it normally, click a sound
// to choose it, or use the arrow keys. Phones keep the rolling wheel.
const MOUSE_LIST = true; // 3.13: the sounds are a plain list everywhere (no rolling wheel)
document.body.classList.toggle('mouse-list', MOUSE_LIST);
function centerWheel(smooth) {
  const wheel = $('wheel');
  const sel = wheel.querySelector('[aria-selected="true"]');
  if (!sel) return;
  if (MOUSE_LIST) {
    // Just bring the chosen sound into view (no rolling to the middle).
    const top = sel.offsetTop, bottom = top + sel.offsetHeight;
    if (top < wheel.scrollTop + 4) wheel.scrollTo({ top: Math.max(0, top - 30), behavior: smooth ? 'smooth' : 'auto' });
    else if (bottom > wheel.scrollTop + wheel.clientHeight - 4) wheel.scrollTo({ top: bottom - wheel.clientHeight + 8, behavior: smooth ? 'smooth' : 'auto' });
    return;
  }
  if (!smooth) wheelProgrammatic = true;
  const top = sel.offsetTop - wheel.clientHeight / 2 + sel.offsetHeight / 2;
  wheel.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' });
}
// The sound is whatever sits in the middle band. Scroll and let go: after the
// wheel settles, it blends gently into that sound. Tapping a sound rolls it to the middle.
let wheelSettle;
let wheelProgrammatic = false;
function centredWheelItem() {
  const wheel = $('wheel');
  const mid = wheel.scrollTop + wheel.clientHeight / 2;
  let best = null;
  for (const el of wheel.querySelectorAll('.wheel-item')) {
    const c = el.offsetTop + el.offsetHeight / 2;
    if (!best || Math.abs(c - mid) < Math.abs(best.c - mid)) best = { el, c };
  }
  return best?.el;
}
function onWheelSettled() {
  const el = centredWheelItem();
  if (!el) return;
  // If it stopped between items (e.g. on a group heading), roll onto the nearest one.
  const wheel = $('wheel');
  const target = el.offsetTop - wheel.clientHeight / 2 + el.offsetHeight / 2;
  if (Math.abs(wheel.scrollTop - target) > 3) { wheel.scrollTo({ top: target, behavior: 'smooth' }); return; }
  wheelProgrammatic = false;
  if (el.dataset.id !== state.presetId) choosePreset(el.dataset.id, false, true);
}
// Only choose a sound once your finger is off the wheel and it has stopped
// moving, so pausing over a sound while scrolling past it doesn't play it.
let wheelTouching = false;
let lastCentred = null;
const scheduleSettle = () => {
  if (MOUSE_LIST) return;
  clearTimeout(wheelSettle);
  if (wheelTouching) return;
  wheelSettle = setTimeout(onWheelSettled, wheelProgrammatic ? 150 : 650);
};
$('wheel').addEventListener('pointerdown', () => { wheelTouching = true; clearTimeout(wheelSettle); }, { passive: true });
$('wheel').addEventListener('touchstart', () => { wheelTouching = true; clearTimeout(wheelSettle); }, { passive: true });
const release = () => { if (wheelTouching) { wheelTouching = false; scheduleSettle(); } };
window.addEventListener('pointerup', release, { passive: true });
window.addEventListener('pointercancel', release, { passive: true });
window.addEventListener('touchend', release, { passive: true });
window.addEventListener('touchcancel', release, { passive: true });
// With a mouse, drag the wheel up and down to roll it (fingers and mouse wheels already scroll).
{
  const wheel = $('wheel');
  let drag = null;
  wheel.addEventListener('pointerdown', (e) => {
    if (MOUSE_LIST || e.pointerType !== 'mouse' || e.button !== 0) return;
    drag = { y: e.clientY, top: wheel.scrollTop, moved: false };
    wheel.style.scrollSnapType = 'none';
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dy = e.clientY - drag.y;
    if (Math.abs(dy) > 4) drag.moved = true;
    if (drag.moved) { wheel.scrollTop = drag.top - dy; e.preventDefault(); }
  });
  const end = () => {
    if (!drag) return;
    const moved = drag.moved;
    drag = null;
    wheel.style.scrollSnapType = '';
    if (moved) {
      // Settle on the nearest sound, as a finger flick would.
      const el = centredWheelItem();
      el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      wheelJustDragged = true;
      setTimeout(() => (wheelJustDragged = false), 50);
    }
  };
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
}
let wheelJustDragged = false;
$('wheel').addEventListener('scroll', () => {
  if (MOUSE_LIST) return;
  // Highlight what's in the middle while scrolling.
  const el = centredWheelItem();
  if (el !== lastCentred) {
    lastCentred?.classList.remove('centred');
    el?.classList.add('centred');
    lastCentred = el;
  }
  scheduleSettle();
}, { passive: true });
$('wheel').addEventListener('click', (e) => {
  if (wheelJustDragged) return; // the end of a drag isn't a tap on a sound
  const b = e.target.closest('.wheel-item');
  if (!b) return;
  if (MOUSE_LIST) { choosePreset(b.dataset.id); return; }
  const wheel = $('wheel');
  wheel.scrollTo({ top: b.offsetTop - wheel.clientHeight / 2 + b.offsetHeight / 2, behavior: 'smooth' });
});
// Arrow keys move through the sounds when the list has focus (computers).
$('wheel').addEventListener('keydown', (e) => {
  if (!MOUSE_LIST || !['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
  e.preventDefault();
  e.stopPropagation();
  const items = [...$('wheel').querySelectorAll('.wheel-item')];
  const i = items.findIndex((x) => x.dataset.id === state.presetId);
  const j = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : Math.max(0, Math.min(items.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)));
  if (j !== i) { choosePreset(items[j].dataset.id); items[j].focus({ preventScroll: true }); }
});

function showSoundName() {
  const name = presetById(state.presetId)?.name || '';
  $('soundName').textContent = name;
  $('dSound').textContent = name;
}
function openSounds() { document.body.classList.add('sound-open'); centerWheel(false); }
function closeSounds() { document.body.classList.remove('sound-open'); }
$('soundTile').addEventListener('click', openSounds);
$('soundClose').addEventListener('click', closeSounds);
$('soundPanel').addEventListener('click', (e) => { if (e.target === $('soundPanel')) closeSounds(); });

function choosePreset(id, fromGesture, fromWheel) {
  if (!AVAILABLE.some((p) => p.id === id)) return;
  state.presetId = id;
  showSoundName();
  if (state.subMode && presetById(id).group !== 'Synths') {
    // Octave bass stays only with the synths; for other sounds it fades away.
    state.subMode = 0;
    $('subMode').value = '0';
    engine.setSubMode(0);
  }
  engine.setPreset(presetById(id));
  warmUp();
  refreshVisuals();
  $('wheel').querySelectorAll('.wheel-item').forEach((x) => x.setAttribute('aria-selected', String(x.dataset.id === id)));
  if (!fromWheel) { wheelProgrammatic = true; centerWheel(true); }
  renderPresetList();
  save();
}

// ---------- Quick controls ----------
const showTone = () => {
  const t = Math.round(state.tone * 10);
  $('toneOut').textContent = t === 0 ? '0' : t < 0 ? `warm ${t}` : `bright +${t}`;
};
$('tone').value = state.tone;
$('tone').addEventListener('input', (e) => {
  let v = Number(e.target.value);
  if (Math.abs(v) < 0.06) v = 0; // snap to the middle
  state.tone = v;
  engine.setTone(v);
  save();
  showTone();
});
$('tone').addEventListener('dblclick', () => { $('tone').value = 0; state.tone = 0; engine.setTone(0); save(); showTone(); });
showTone();
$('subMode').value = String(state.subMode);
$('subMode').addEventListener('change', (e) => { state.subMode = Number(e.target.value); engine.setSubMode(state.subMode); save(); });

let userSounds = []; // [{ id, name }]
// ---------- Ambience picker: tap to hear one, ★ to add it to the rotating fade ----------
let ambPlayingId = null;
let auditioning = false;
const ambName = (id) => AMBIENCES.find((a) => a.id === id)?.name || userSounds.find((u) => u.id === id)?.name || '';
function ambLabel() {
  if (state.ambVolume <= 0.001 || state.ambience === 'off') return 'None';
  if (state.ambience === 'rotate') return `↻ Rotating · ${ambPlayingId ? ambName(ambPlayingId) : state.ambFavs.length ? '…' : 'star some ★'}`;
  if (state.ambience === 'drift') return `≋ Drifting · ${ambPlayingId ? ambName(ambPlayingId) : '…'}`;
  return ambName(state.ambience);
}
// The buttons show what's playing (while rotating: which one, in the special colour).
function showAmbPlaying(id) {
  if (id !== undefined) { ambPlayingId = id; refreshVisuals(); }
  const special = state.ambVolume > 0.001 && (state.ambience === 'rotate' || state.ambience === 'drift');
  for (const b of document.querySelectorAll('.amb-btn')) {
    b.querySelector('.val').textContent = ambLabel();
    b.classList.toggle('special', special);
  }
  if (!$('ambOverlay').hidden) renderAmbSheet();
}
function renderAmbSheet() {
  const row = (a, cls = '') => {
    const fav = state.ambFavs.includes(a.id);
    const on = state.ambience === a.id && state.ambVolume > 0.001;
    const playingNow = (state.ambience === 'rotate' || state.ambience === 'drift') && ambPlayingId === a.id;
    const star = cls ? '' : `<button class="amb-star" data-star="${a.id}" aria-pressed="${fav}" aria-label="Favourite ${esc(a.name)}">${fav ? '★' : '☆'}</button>`;
    return `<li class="${cls}"><button class="amb-row" data-amb="${a.id}" aria-pressed="${on}">
      <span class="dot">${on ? '●' : playingNow ? '◐' : ''}</span><span class="nm">${esc(a.name)}</span></button>${star}</li>`;
  };
  const specials = AMBIENCES.filter((a) => ['rotate', 'drift'].includes(a.id));
  const plain = AMBIENCES.filter((a) => !['off', 'rotate', 'drift'].includes(a.id));
  $('ambList').innerHTML = row(AMBIENCES[0], 'none') + specials.map((a) => row(a, 'special')).join('') +
    plain.map((a) => row(a)).join('') + (userSounds.length ? '<li class="sub">Your sounds</li>' + userSounds.map((u) => row(u)).join('') : '');
}
async function openAmbSheet() {
  renderAmbSheet();
  $('ambOverlay').hidden = false;
}
function closeAmbSheet() {
  $('ambOverlay').hidden = true;
  if (auditioning && !engine.playing && engine.ctx) engine.ambience.setOn(false, 1.5);
  auditioning = false;
}
document.querySelectorAll('.amb-btn').forEach((b) => b.addEventListener('click', openAmbSheet));
$('ambOverlay').addEventListener('click', async (e) => {
  if (e.target === $('ambOverlay') || e.target.closest('[data-close]')) return closeAmbSheet();
  const st = e.target.closest('[data-star]');
  if (st) {
    const id = st.dataset.star;
    state.ambFavs = state.ambFavs.includes(id) ? state.ambFavs.filter((x) => x !== id) : [...state.ambFavs, id];
    if (engine.ctx) engine.ambience.favourites = state.ambFavs;
    save();
    showAmbPlaying();
    renderAmbSheet();
    return;
  }
  const r = e.target.closest('[data-amb]');
  if (!r) return;
  // Choosing one plays it straight away, even with the drone stopped, so you can hear it.
  if (!engine.playing) {
    await engine.init();
    if (engine.ctx.state !== 'running') await engine.ctx.resume();
    await loadUserSounds(true);
    auditioning = true;
  }
  setAmbience(r.dataset.amb);
  if (!engine.playing) engine.ambience.setOn(r.dataset.amb !== 'off', 1);
  renderAmbSheet();
});
function refreshAmbienceLists() {
  showAmbPlaying();
  $('userSoundList').innerHTML = userSounds.length
    ? userSounds.map((u) => `<li><span>${esc(u.name)}</span><button data-del="${u.id}" aria-label="Remove ${esc(u.name)}">✕</button></li>`).join('')
    : '<li class="empty">None yet.</li>';
}
async function loadUserSounds(intoEngine) {
  const all = await listUserSounds();
  userSounds = all.map(({ id, name }) => ({ id, name }));
  refreshAmbienceLists();
  if (intoEngine && engine.ctx) {
    for (const u of all) {
      if (!engine.ambience.userBuffers[u.id]) {
        try { await engine.ambience.addUserSound(u.id, u.data); } catch (e) { console.warn('could not decode', u.name, e); }
      }
    }
  }
}
$('userSoundFile').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  const id = 'user:' + uid();
  const name = f.name.replace(/\.[^.]+$/, '').slice(0, 40);
  try {
    const data = await f.arrayBuffer();
    if (engine.ctx) await engine.ambience.addUserSound(id, data);
    await saveUserSound(id, name, data);
    await loadUserSounds(false);
    $('userSoundMsg').textContent = `Added “${name}”.`;
  } catch (err) {
    $('userSoundMsg').textContent = 'That file couldn’t be read as audio. Try an MP3, M4A, WAV or OGG file.';
  }
});
$('userSoundList').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-del]');
  if (!b) return;
  await removeUserSound(b.dataset.del);
  if (state.ambience === b.dataset.del) setAmbience('off');
  await loadUserSounds(false);
});
// The ambience plays only when its volume is above zero.
function applyAmbience() {
  if (!engine.ctx) return;
  engine.ambience.favourites = state.ambFavs;
  engine.ambience.onPlaying = showAmbPlaying;
  engine.ambience.setVolume(state.ambVolume);
  engine.ambience.select(state.ambVolume > 0.001 ? state.ambience : 'off');
}
function setAmbience(id) {
  if (id !== state.ambience) ambPlayingId = null;
  state.ambience = id;
  if (id !== 'off' && state.ambVolume < 0.01) setAmbVolume(0.25); // picking one turns it up
  applyAmbience();
  showAmbPlaying();
  refreshVisuals();
  save();
}
function setAmbVolume(v) {
  state.ambVolume = v;
  $('ambVolQuick').value = v;
  $('ambVolume').value = v;
  $('ambVolumeOut').textContent = `${Math.round(v * 100)}%`;
  applyAmbience();
  showAmbPlaying();
  save();
}
$('ambVolQuick').value = state.ambVolume;
$('ambVolQuick').addEventListener('input', (e) => setAmbVolume(Number(e.target.value)));


// ---------- Chords & Songs view ----------
const KEY_LAYOUT = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const BLACK = new Set([1, 3, 6, 8, 10]);

function buildPickers() {
  const roots = Array.from({ length: 12 }, (_, pc) => `<button data-pc="${pc}">${rootButtonLabel(pc)}</button>`).join('');
  $('rootPicker').innerHTML = roots;
  $('scaleRootPicker').innerHTML = roots;
  $('qualityPicker').innerHTML = QUALITIES.filter((q) => q.basic).map((q) => `<button data-q="${q.id}">${qualityButtonLabel(q)}</button>`).join('');
  $('advancedPicker').innerHTML = QUALITY_GROUPS.map((g) => `
    <div class="adv-group"><span class="field-name">${g}</span><div class="qualities">
      ${QUALITIES.filter((q) => q.group === g).map((q) => `<button data-q="${q.id}">${qualityButtonLabel(q)}</button>`).join('')}
    </div></div>`).join('');
  const bassOpts = '<option value="">Root</option>' + Array.from({ length: 12 }, (_, pc) => `<option value="${pc}">${noteName(pc)}</option>`).join('');
  $('bassPicker').innerHTML = bassOpts.replace('>Root<', '>Root (no slash)<');
  $('notesBass').innerHTML = bassOpts.replace('>Root<', '>Lowest note<');
  const kb = KEY_LAYOUT.map((pc) => `<button class="key ${BLACK.has(pc) ? 'black' : 'white'}" data-pc="${pc}">${noteName(pc)}</button>`).join('');
  $('notesKeyboard').innerHTML = kb;
  $('scaleKeyboard').innerHTML = kb;
  $('scaleSelect').innerHTML = SCALE_GROUPS.map((g) => `<optgroup label="${g}">${SCALES.filter((s) => s.group === g).map((s) => `<option value="${s.id}">${s.name}</option>`).join('')}</optgroup>`).join('')
    + '<optgroup label="Your own"><option value="custom">Make a scale…</option></optgroup>';
  $('templates').innerHTML += TEMPLATES.map((t, i) => `<option value="${i}">${t.name}</option>`).join('');
}

function renderChordsView() {
  const n = steps().length;
  if (state.selected >= n) state.selected = n - 1;
  $('chordCount').textContent = `${n} of ${maxSteps()} steps`;
  if (document.activeElement !== $('songTitle')) $('songTitle').value = state.song.title || 'Untitled';
  const meta = [state.song.composer, state.song.style, state.song.key && `key of ${state.song.key.replace(/-$/, ' minor')}`].filter(Boolean).join(' · ');
  $('songMeta').textContent = meta + (state.song.source === 'ireal' ? (meta ? ' · ' : '') + 'from iReal Pro' : '');
  const act = active();
  const tapMute = state.tapMode === 'mute';
  $('tapSeg').querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tap === state.tapMode)));
  const muted = steps().filter((x) => x.muted).length;
  $('muteInfo').textContent = muted ? `${muted} muted · ${act.length} will play` : '';
  $('editor').hidden = tapMute;
  $('chordGrid').innerHTML = steps().map((c, i) => {
    const l = stepLabel(c);
    const v = c.muted ? null : voicings[act.indexOf(c)];
    const notes = v ? v.upper.slice().reverse().map(midiName).join(' ') : '';
    return `<li><button data-i="${i}" class="${!tapMute && i === state.selected ? 'selected' : ''} ${c.muted ? 'muted' : ''} t-${stepType(c)}" aria-label="${tapMute ? (c.muted ? 'Unmute' : 'Mute') : 'Edit'} step ${i + 1}">
      <span class="num">${i + 1}</span><span class="sym">${l.main}</span>${l.sub ? `<span class="subl">${l.short || l.sub}</span>` : ''}<span class="notes">${notes}</span></button></li>`;
  }).join('') + `<li><button class="add" id="addChord" aria-label="Add a step" ${n >= maxSteps() ? 'disabled' : ''}>+</button></li>`;

  const s = steps()[state.selected];
  const type = stepType(s);
  $('editorTitle').textContent = `Step ${state.selected + 1}`;
  $('typeSeg').querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.type === type)));
  document.querySelectorAll('#editor .panel').forEach((p) => (p.hidden = p.dataset.panel !== type));
  if (type === 'chord') {
    $('rootPicker').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.pc) === s.root)));
    document.querySelectorAll('#qualityPicker button, #advancedPicker button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.q === s.quality)));
    $('bassPicker').value = s.bass == null || s.bass === s.root ? '' : String(s.bass);
  } else if (type === 'notes') {
    const set = new Set(s.pcs || []);
    $('notesKeyboard').querySelectorAll('.key').forEach((k) => k.setAttribute('aria-pressed', String(set.has(Number(k.dataset.pc)))));
    $('notesBass').value = s.bass == null ? '' : String(s.bass);
    if (document.activeElement !== $('notesName')) $('notesName').value = s.name || '';
  } else {
    $('scaleRootPicker').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.pc) === s.root)));
    $('scaleSelect').value = s.scale;
    $('customScale').hidden = s.scale !== 'custom';
    const abs = new Set((s.pcs || [0]).map((x) => (x + s.root) % 12));
    $('scaleKeyboard').querySelectorAll('.key').forEach((k) => k.setAttribute('aria-pressed', String(abs.has(Number(k.dataset.pc)))));
    if (document.activeElement !== $('scaleName')) $('scaleName').value = s.name || '';
  }
  $('advancedToggle').checked = state.advanced;
  $('advancedPicker').hidden = !state.advanced;
  $('moveLeft').disabled = state.selected === 0;
  $('moveRight').disabled = state.selected === n - 1;
  $('duplicate').disabled = n >= maxSteps();
  $('remove').disabled = n <= MIN_CHORDS;
  if (document.activeElement !== $('quickText')) {
    $('quickText').value = steps().filter((x) => stepType(x) === 'chord').length === n
      ? steps().map((x) => stepLabel(x).main).join(' ').replace(/♯/g, '#').replace(/♭/g, 'b')
      : '';
  }
  $('loopToggle').checked = state.loop;
}

function editSelected(patch) {
  const s = steps()[state.selected];
  Object.assign(s, patch);
  if ('root' in patch) delete s.spelling;
  recompute();
}

$('chordGrid').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.id === 'addChord') {
    if (steps().length >= maxSteps()) return;
    steps().push(structuredClone(steps()[steps().length - 1]));
    state.selected = steps().length - 1;
    recompute();
    $('editor').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    return;
  }
  const i = Number(b.dataset.i);
  if (state.tapMode === 'mute') {
    const s = steps()[i];
    if (!s.muted && steps().filter((x) => !x.muted).length <= MIN_CHORDS) return; // keep at least two
    s.muted = !s.muted;
    if (!s.muted) delete s.muted;
    current = Math.min(current, active().length - 1);
    recompute();
    return;
  }
  state.selected = i;
  renderChordsView();
});
$('tapSeg').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-tap]');
  if (!b) return;
  state.tapMode = b.dataset.tap;
  save();
  renderChordsView();
});
$('unmuteAll').addEventListener('click', () => { steps().forEach((x) => delete x.muted); recompute(); });

$('typeSeg').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-type]');
  if (!b) return;
  const s = steps()[state.selected];
  const t = b.dataset.type;
  if (stepType(s) === t) return;
  const root = s.root ?? (s.pcs || [0])[0];
  let next;
  if (t === 'chord') next = { type: 'chord', root, quality: '', bass: null };
  else if (t === 'notes') next = { type: 'notes', pcs: [root, (root + 4) % 12, (root + 7) % 12], bass: null, name: '' };
  else next = { type: 'scale', root, scale: 'dorian' };
  steps()[state.selected] = next;
  recompute();
});
$('rootPicker').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) editSelected({ root: Number(b.dataset.pc) }); });
$('scaleRootPicker').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const s = steps()[state.selected];
  const newRoot = Number(b.dataset.pc);
  // Keep a custom scale's notes where they are relative to the new root.
  editSelected({ root: newRoot });
  if (s.scale === 'custom') recompute();
});
const pickQuality = (e) => { const b = e.target.closest('button[data-q]'); if (b) editSelected({ quality: b.dataset.q }); };
$('qualityPicker').addEventListener('click', pickQuality);
$('advancedPicker').addEventListener('click', pickQuality);
$('advancedToggle').addEventListener('change', (e) => { state.advanced = e.target.checked; save(); renderChordsView(); });
$('bassPicker').addEventListener('change', (e) => editSelected({ bass: e.target.value === '' ? null : Number(e.target.value) }));
$('notesKeyboard').addEventListener('click', (e) => {
  const k = e.target.closest('.key');
  if (!k) return;
  const s = steps()[state.selected];
  const pc = Number(k.dataset.pc);
  const set = new Set(s.pcs || []);
  if (set.has(pc)) { if (set.size > 1) set.delete(pc); } else set.add(pc);
  editSelected({ pcs: [...set].sort((a, b) => a - b) });
});
$('notesBass').addEventListener('change', (e) => {
  const v = e.target.value === '' ? null : Number(e.target.value);
  const s = steps()[state.selected];
  const pcs = new Set(s.pcs || []);
  if (v != null) pcs.add(v);
  editSelected({ bass: v, pcs: [...pcs].sort((a, b) => a - b) });
});
$('notesName').addEventListener('change', (e) => editSelected({ name: e.target.value.trim() }));
$('scaleSelect').addEventListener('change', (e) => {
  const s = steps()[state.selected];
  const patch = { scale: e.target.value };
  if (e.target.value === 'custom' && !s.pcs) patch.pcs = [0, 2, 3, 5, 7, 9, 10];
  editSelected(patch);
});
$('scaleKeyboard').addEventListener('click', (e) => {
  const k = e.target.closest('.key');
  if (!k) return;
  const s = steps()[state.selected];
  const rel = (Number(k.dataset.pc) - s.root + 12) % 12;
  if (rel === 0) return; // the root stays
  const set = new Set(s.pcs || [0]);
  set.has(rel) ? set.delete(rel) : set.add(rel);
  set.add(0);
  editSelected({ pcs: [...set].sort((a, b) => a - b) });
});
$('scaleName').addEventListener('change', (e) => editSelected({ name: e.target.value.trim() }));

function move(dir) {
  const i = state.selected, j = i + dir;
  if (j < 0 || j >= steps().length) return;
  [steps()[i], steps()[j]] = [steps()[j], steps()[i]];
  state.selected = j;
  recompute();
}
$('moveLeft').addEventListener('click', () => move(-1));
$('moveRight').addEventListener('click', () => move(1));
$('duplicate').addEventListener('click', () => {
  if (steps().length >= maxSteps()) return;
  steps().splice(state.selected + 1, 0, structuredClone(steps()[state.selected]));
  state.selected++;
  recompute();
});
$('remove').addEventListener('click', () => {
  if (steps().length <= MIN_CHORDS) return;
  steps().splice(state.selected, 1);
  state.selected = Math.max(0, state.selected - 1);
  recompute();
});

function applyText(text) {
  const { chords, errors } = parseProgression(text);
  const err = $('quickError');
  if (errors.length) { err.textContent = `Couldn't read: ${errors.slice(0, 5).join(', ')}. Try names like C, F#m7, Bb7b9 or G/B.`; return false; }
  if (chords.length < MIN_CHORDS || chords.length > maxSteps()) { err.textContent = `Enter between ${MIN_CHORDS} and ${maxSteps()} chords (you entered ${chords.length}).`; return false; }
  err.textContent = '';
  state.song.steps = chords;
  state.selected = 0;
  current = 0;
  recompute();
  return true;
}
$('quickApply').addEventListener('click', () => { $('quickText').blur(); applyText($('quickText').value); });
$('templates').addEventListener('change', (e) => {
  const t = TEMPLATES[Number(e.target.value)];
  if (t && applyText(t.text)) { state.song.title = t.name; renderChordsView(); save(); }
  e.target.value = '';
});
$('transDown').addEventListener('click', () => { state.song.steps = steps().map((c) => transposeStep(c, -1)); recompute(); });
$('transUp').addEventListener('click', () => { state.song.steps = steps().map((c) => transposeStep(c, 1)); recompute(); });
// Transpose on the Play screen: the whole current song up or down a semitone.
const transposeSong = (n) => {
  state.song.steps = steps().map((c) => transposeStep(c, n));
  recompute();
  flashReadout(`Song moved ${n > 0 ? 'up' : 'down'} a semitone`, 1400);
};
$('playTransDown').addEventListener('click', () => transposeSong(-1));
$('playTransUp').addEventListener('click', () => transposeSong(1));
$('loopToggle').addEventListener('change', (e) => { state.loop = e.target.checked; recompute(); });
$('songTitle').addEventListener('change', (e) => { state.song.title = e.target.value.trim() || 'Untitled'; save(); });

// ---------- Song / Random mode ----------
function renderMode() {
  $('modeSeg').querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.mode === state.mode)));
  document.querySelectorAll('[data-song-only]').forEach((el) => (el.hidden = isRandom()));
  applySongView();
  $('randomPanel').hidden = !isRandom();
  $('far').value = state.far; $('farPlay').value = state.far;
  $('colours').value = state.colours; $('coloursPlay').value = state.colours;
  $('randToggle').checked = isRandom();
  $('saveRandomPlay').hidden = !isRandom();
  $('playModeSeg').querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.mode === state.mode)));
  renderColoursList();
  $('farOut').textContent = Math.round(state.far * 100);
  syncPlayType();
}
function renderColoursList() {
  $('coloursList').innerHTML = [...$('coloursPlay').options].map((o) =>
    `<li><button data-v="${o.value}" aria-pressed="${o.value === state.colours}">${o.textContent}<span class="mark" aria-hidden="true"></span></button></li>`).join('');
}
$('chordsBtn').addEventListener('click', () => { renderMode(); openOverlay('chordsOverlay'); });
$('playModeSeg').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-mode]');
  if (b) setMode(b.dataset.mode);
});
$('coloursList').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-v]');
  if (!b) return;
  setColours(b.dataset.v);
  renderColoursList();
});
$('staffSave').addEventListener('click', () => $('saveChords').click());
// Random chords can be switched on right on the Play screen; its options then appear there too.
$('randToggle').addEventListener('change', (e) => setMode(e.target.checked ? 'random' : 'song'));
$('modeSeg').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-mode]');
  if (b) setMode(b.dataset.mode);
});
function setMode(mode) {
  if (mode === state.mode) return renderMode();
  state.mode = mode;
  if (isRandom()) startRandom();
  else { liveVoicing = voicings[current]; engine.setNotes(notesOf(liveVoicing), true); }
  save();
  renderMode();
  renderPlay(false);
}
const setFar = (v) => {
  state.far = v;
  $('farOut').textContent = Math.round(v * 100);
  $('far').value = v; $('farPlay').value = v;
  if (isRandom() && rand.cur) { makeNext(); renderPlay(false); }
  save();
};
$('far').addEventListener('input', (e) => setFar(Number(e.target.value)));
$('farPlay').addEventListener('input', (e) => setFar(Number(e.target.value)));
const setColours = (v) => {
  state.colours = v; $('colours').value = v; $('coloursPlay').value = v;
  if (!$('chordsOverlay').hidden) renderColoursList();
  if (isRandom() && rand.cur) {
    // Pick a new next chord with the new colours (a different one, so the change shows).
    const was = rand.next && stepShortText(rand.next.step);
    for (let k = 0; k < 6; k++) { makeNext(); if (stepShortText(rand.next.step) !== was) break; }
    renderPlay(false);
  }
  save();
};
$('colours').addEventListener('change', (e) => setColours(e.target.value));
$('coloursPlay').addEventListener('change', (e) => setColours(e.target.value));
$('saveRandomPlay').addEventListener('click', () => $('saveRandom').click());
$('saveRandom').addEventListener('click', () => {
  const played = [...rand.history.map((h) => h.step), rand.cur?.step].filter(Boolean);
  if (played.length < MIN_CHORDS) { flashReadout('Play a few chords first'); $('saveRandom').textContent = 'Play a few chords first'; setTimeout(() => ($('saveRandom').textContent = 'Turn the last chords into a song'), 1800); return; }
  state.song = newSong(structuredClone(played));
  state.song.title = 'Random find';
  state.mode = 'song';
  current = played.length - 1;
  recompute();
  renderMode();
  saveCurrentSong(true);
  flashReadout('Kept as a song: “Random find” (in Songs)', 2500);
});

// ---------- Song library ----------
let libFilter = 'mine';
function openOverlay(id) { $(id).hidden = false; }
function closeOverlay(el) { el.closest('.overlay').hidden = true; }
document.querySelectorAll('.overlay').forEach((o) => o.addEventListener('click', (e) => {
  if (e.target === o || e.target.closest('[data-close]')) o.hidden = true;
}));

function saveCurrentSong(silent) {
  const copy = structuredClone(state.song);
  copy.updated = Date.now();
  const i = songs.findIndex((s) => s.id === copy.id);
  if (i >= 0) songs[i] = copy; else songs.push(copy);
  putSong(copy);
  if (!silent) { $('saveSong').textContent = 'Saved ✓'; setTimeout(() => ($('saveSong').textContent = 'Save'), 1500); }
}
// Saving a song you've edited takes you straight to playing it.
$('saveSong').addEventListener('click', () => { saveCurrentSong(true); goPlay(); flashReadout(`Saved “${state.song.title || 'Untitled'}” — ready to play`, 2200); });
/** Tap a song in the list: load it and go to the Play screen. */
function playSongNow(s) {
  if (isRandom()) setMode('song');
  loadSong(s);
  rememberViewed(s.id);
  goPlay();
  renderPlay(true);
}

function loadSong(song) {
  state.song = structuredClone(song);
  if (LITE) state.song.steps = state.song.steps.slice(0, 5);
  if (WEB) state.song.steps = state.song.steps.slice(0, 12);
  state.tapMode = song.source === 'ireal' ? 'mute' : 'edit';
  state.selected = 0;
  current = 0;
  recompute();
}

let libPlaylist = '';
let libSort = 'title';
const isMainList = (l) => /^backup$/i.test(l); // a backup's whole-library list, not a real playlist
// Sorting and grouping like iReal Pro: by title, composer (surname), style or key; a playlist keeps its own order.
const sortTitle = (t) => String(t || '').replace(/^(the|a|an)\s+/i, '').replace(/^[^a-z0-9]+/i, '');
const surname = (c) => {
  // iReal Pro writes names surname-first ("Ferret Pierre 'Baro'"); two-word names were already turned round on import.
  const words = String(c || '').replace(/\(.*?\)/g, '').split(/,|&|\/| and /)[0].trim().split(/\s+/);
  const w = words.length === 2 ? words[1] : words[0];
  return (w || '').replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
};
const fold = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const cleanComposer = (c) => String(c || '').replace(/\s*\(.*?\)/g, '').trim();
// Each sort: g = the group a song belongs to (sorts first), label = its heading, t = the order inside the group.
const SORTS = {
  title: { name: 'Title', g: (s) => { const c = sortTitle(fold(s.title))[0] || '#'; return /[a-z]/.test(c) ? c : '#'; }, label: (s, g) => g.toUpperCase() },
  composer: { name: 'Composer', g: (s) => { const sn = fold(surname(s.composer)); return /[a-z]/.test(sn) ? sn + '|' + fold(cleanComposer(s.composer)) : '~'; },
    label: (s, g) => (g === '~' ? 'Unknown composer' : cleanComposer(s.composer)) },
  style: { name: 'Style', g: (s) => fold(s.style) || '~', label: (s, g) => (g === '~' ? 'No style' : s.style) },
  key: { name: 'Key', g: (s) => fold(s.key) || '~', label: (s, g) => (g === '~' ? 'No key' : `Key of ${s.key}`) },
  order: { name: 'Playlist order' }
};
// Lists: "" = all songs, "fav" = Favourites, "recent" = recently viewed, "u:Name" = my playlists,
// "i:Name" = iReal Pro playlists.
if (!state.lists || typeof state.lists !== 'object') state.lists = {};
if (!state.lists.Favourites) state.lists.Favourites = [];
if (!Array.isArray(state.recent)) state.recent = [];
const userLists = () => Object.keys(state.lists).filter((n) => n !== 'Favourites').sort((a, b) => a.localeCompare(b));
const isFav = (id) => state.lists.Favourites.includes(id);
function listIds(sel) {
  if (sel === 'fav') return state.lists.Favourites;
  if (sel === 'recent') return state.recent;
  if (sel.startsWith('u:')) return state.lists[sel.slice(2)] || [];
  return null;
}
function rememberViewed(id) {
  state.recent = [id, ...state.recent.filter((x) => x !== id)].slice(0, 40);
  save();
}
function renderLibrary() {
  const q = $('libSearch').value.trim().toLowerCase();
  $('libSeg').querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.filter === libFilter)));
  const iLists = [...new Set(songs.flatMap((x) => x.playlists || []))].filter((l) => !isMainList(l)).sort();
  const valid = ['', 'fav', 'recent', ...userLists().map((n) => 'u:' + n), ...iLists.map((n) => 'i:' + n)];
  if (!valid.includes(libPlaylist)) libPlaylist = '';
  const opt = (v, label) => `<option value="${esc(v)}" ${v === libPlaylist ? 'selected' : ''}>${esc(label)}</option>`;
  $('libPlaylist').hidden = false;
  $('libPlaylist').innerHTML = opt('', 'All songs') + opt('fav', `★ Favourites (${state.lists.Favourites.length})`) + opt('recent', 'Recently viewed')
    + (userLists().length ? `<optgroup label="My playlists">${userLists().map((n) => opt('u:' + n, `${n} (${state.lists[n].length})`)).join('')}</optgroup>` : '')
    + (iLists.length ? `<optgroup label="iReal Pro playlists">${iLists.map((n) => opt('i:' + n, n)).join('')}</optgroup>` : '')
    + '<option value="new">＋ New playlist…</option>';
  const inList = !!libPlaylist;
  const ids = listIds(libPlaylist);
  const iName = libPlaylist.startsWith('i:') ? libPlaylist.slice(2) : null;
  const userList = libPlaylist.startsWith('u:') ? libPlaylist.slice(2) : null;
  $('libListDel').hidden = !userList;
  // A list shows every song in it, whatever the My songs / iReal Pro switch says.
  $('libSeg').classList.toggle('dim', inList);
  if (libSort === 'order' && !inList) libSort = 'title';
  $('libSort').innerHTML = Object.entries(SORTS).filter(([id]) => id !== 'order' || inList)
    .map(([id, o]) => `<option value="${id}" ${id === libSort ? 'selected' : ''}>${id === 'order' ? (libPlaylist === 'recent' ? 'Most recent' : 'List order') : o.name}</option>`).join('');
  const byId = new Map(songs.map((x) => [x.id, x]));
  let list = ids ? ids.map((id) => byId.get(id)).filter(Boolean)
    : songs.filter((s) => iName ? (s.playlists || []).includes(iName) : libFilter === 'all' || (libFilter === 'ireal' ? s.source === 'ireal' : s.source !== 'ireal'));
  list = list.filter((s) => !q || [s.title, s.composer, s.style, s.key].join(' ').toLowerCase().includes(q));
  const sort = SORTS[libSort];
  const groupOf = new Map();
  if (libSort === 'order') {
    if (iName) list.sort((a, b) => (a.order?.[iName] ?? 1e9) - (b.order?.[iName] ?? 1e9) || a.title.localeCompare(b.title));
    // (my lists and recent are already in their own order)
  } else {
    const cmp = (x, y) => (x === y ? 0 : x === '~' ? 1 : y === '~' ? -1 : x.localeCompare(y, undefined, { numeric: true }));
    for (const s of list) groupOf.set(s, [sort.g(s), sortTitle(fold(s.title))]);
    list.sort((a, b) => { const [ga, ta] = groupOf.get(a), [gb, tb] = groupOf.get(b); return cmp(ga, gb) || ta.localeCompare(tb, undefined, { numeric: true }); });
  }
  const total = list.length;
  const LIMIT = 300; // keep the list quick on older phones
  list = list.slice(0, LIMIT);
  let lastGroup = null;
  const rows = [];
  list.forEach((s, i) => {
    const g = sort.g && groupOf.get(s)[0];
    if (sort.g && g !== lastGroup) { rows.push(`<li class="group">${esc(sort.label(s, g))}</li>`); lastGroup = g; }
    const num = libSort === 'order' && libPlaylist !== 'recent' ? `<span class="n">${i + 1}</span>` : '';
    const fav = isFav(s.id);
    rows.push(`<li><button class="song-row" data-id="${s.id}" aria-label="Play ${esc(s.title)}"><span class="t">${num}${esc(s.title)}</span>
        <span class="m">${esc([s.composer, s.style, s.key && libSort !== 'key' ? s.key : '', `${s.steps.length} chords`].filter(Boolean).join(' · '))}</span></button>
        <button class="edit" data-edit="${s.id}" aria-label="Edit ${esc(s.title)}"><svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg></button>
        <button class="star${fav ? ' on' : ''}" data-fav="${s.id}" aria-pressed="${fav}" aria-label="Favourite">${fav ? '★' : '☆'}</button>
        <button class="add" data-add="${s.id}" aria-label="Add to a playlist">＋</button>
        ${userList ? `<button class="del" data-out="${s.id}" aria-label="Take out of this playlist">−</button>`
          : `<button class="del" data-del="${s.id}" aria-label="Delete ${esc(s.title)}">✕</button>`}</li>`);
  });
  const emptyMsg = libPlaylist === 'fav' ? 'No favourites yet — tap ☆ next to a song.'
    : libPlaylist === 'recent' ? 'Songs you open will appear here.'
    : userList ? 'This playlist is empty — tap ＋ next to any song to add it.'
    : libFilter === 'ireal' ? 'No iReal Pro songs yet — tap Import.' : q ? 'No matches.' : 'No saved songs yet. Build a progression and tap Save.';
  $('songList').innerHTML = total
    ? rows.join('') + (total > LIMIT ? `<li class="empty">Showing ${LIMIT} of ${total} — type to search.</li>` : '')
    : `<li class="empty">${q && total === 0 ? 'No matches.' : emptyMsg}</li>`;
  $('libCount').textContent = `${total} song${total === 1 ? '' : 's'}`;
}
function newPlaylist() {
  const name = (prompt('Name for the new playlist:') || '').trim();
  if (!name) return null;
  if (name === 'Favourites' || state.lists[name]) { alert('There is already a playlist with that name.'); return null; }
  state.lists[name] = [];
  save();
  return name;
}
// "Add to playlist" picker.
let addingId = null;
function openAddSheet(id) {
  addingId = id;
  const s = songs.find((x) => x.id === id);
  $('addListTitle').textContent = s ? `Add “${s.title}” to…` : 'Add to…';
  $('addListItems').innerHTML = ['Favourites', ...userLists()].map((n) => {
    const on = state.lists[n].includes(id);
    return `<li><button class="amb-row" data-list="${esc(n)}" aria-pressed="${on}"><span class="dot">${on ? '✓' : ''}</span>${n === 'Favourites' ? '★ Favourites' : esc(n)}</button></li>`;
  }).join('') + '<li><button class="amb-row" data-list="" ><span class="dot">＋</span>New playlist…</button></li>';
  openOverlay('addListOverlay');
}
$('addListItems').addEventListener('click', (e) => {
  const b = e.target.closest('[data-list]');
  if (!b || !addingId) return;
  let name = b.dataset.list;
  if (!name) { name = newPlaylist(); if (!name) return; state.lists[name].push(addingId); }
  else {
    const l = state.lists[name];
    if (l.includes(addingId)) state.lists[name] = l.filter((x) => x !== addingId);
    else l.push(addingId);
  }
  save();
  openAddSheet(addingId);
  renderLibrary();
});
const esc = (t) => String(t || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// The Song tab has two views: the list of songs (with Add a song), and the open song's editor.
let songView = 'list';
function applySongView() {
  if (isRandom()) return;
  $('songsList').hidden = songView !== 'list';
  $('songEditor').hidden = songView !== 'edit';
}
async function showSongList() { songView = 'list'; applySongView(); await songsReady; renderLibrary(); $('app').scrollTop = 0; }
function showSongEditor() { songView = 'edit'; applySongView(); $('app').scrollTop = 0; }
$('openLibrary').addEventListener('click', showSongList);
$('playSongBtn').addEventListener('click', () => { if (songs.some((x) => x.id === state.song.id)) saveCurrentSong(true); goPlay(); });
songsReady.then(() => { if (songView === 'list') renderLibrary(); });
$('libPlaylist').addEventListener('change', (e) => {
  let v = e.target.value;
  if (v === 'new') { const n = newPlaylist(); v = n ? 'u:' + n : libPlaylist; }
  libPlaylist = v;
  if (libPlaylist && libPlaylist !== 'fav') libSort = 'order';
  renderLibrary();
  $('songList').scrollTop = 0;
});
$('libListDel').addEventListener('click', () => {
  const name = libPlaylist.slice(2);
  if (!confirm(`Delete the playlist “${name}”? (The songs stay in your library.)`)) return;
  delete state.lists[name];
  save();
  libPlaylist = '';
  renderLibrary();
});
$('libSort').addEventListener('change', (e) => { libSort = e.target.value; renderLibrary(); });
$('libSearch').addEventListener('input', renderLibrary);
$('libSeg').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { libFilter = b.dataset.filter; renderLibrary(); } });
$('songList').addEventListener('click', (e) => {
  const fav = e.target.closest('[data-fav]');
  if (fav) {
    const id = fav.dataset.fav, l = state.lists.Favourites;
    state.lists.Favourites = l.includes(id) ? l.filter((x) => x !== id) : [...l, id];
    save(); renderLibrary();
    return;
  }
  const add = e.target.closest('[data-add]');
  if (add) { openAddSheet(add.dataset.add); return; }
  const out = e.target.closest('[data-out]');
  if (out) {
    const name = libPlaylist.slice(2);
    state.lists[name] = (state.lists[name] || []).filter((x) => x !== out.dataset.out);
    save(); renderLibrary();
    return;
  }
  const del = e.target.closest('[data-del]');
  if (del) {
    const s = songs.find((x) => x.id === del.dataset.del);
    if (s && confirm(`Delete “${s.title}”?`)) {
      songs = songs.filter((x) => x !== s); deleteSong(s.id);
      for (const n of Object.keys(state.lists)) state.lists[n] = state.lists[n].filter((x) => x !== s.id);
      state.recent = state.recent.filter((x) => x !== s.id);
      save(); renderLibrary();
    }
    return;
  }
  const edit = e.target.closest('[data-edit]');
  if (edit) {
    const s = songs.find((x) => x.id === edit.dataset.edit);
    if (s) { if (isRandom()) setMode('song'); loadSong(s); rememberViewed(s.id); showSongEditor(); }
    return;
  }
  const row = e.target.closest('.song-row');
  if (!row) return;
  const s = songs.find((x) => x.id === row.dataset.id);
  if (s) playSongNow(s);
});
function startNewSong() {
  state.song = newSong(parseProgression('C G').chords);
  state.selected = 0; current = 0;
  recompute();
  $('songTitle').focus();
}
$('libNew').addEventListener('click', () => { startNewSong(); showSongEditor(); });
$('newSongBtn').addEventListener('click', startNewSong);
$('libImportBtn').hidden = NO_IREAL;
$('libImportBtn').addEventListener('click', () => { $('importPanel').hidden = !$('importPanel').hidden; });

async function doImport(text) {
  $('importResult').textContent = 'Reading…';
  await new Promise((r) => setTimeout(r, 30));
  const { songs: found, playlists } = importIReal(text);
  if (!found.length) { $('importResult').textContent = 'No iReal Pro songs found. Paste the whole link (it starts with irealb://) or choose the shared HTML or backup file.'; return; }
  await songsReady;
  // Re-importing the same backup updates songs instead of adding copies.
  const key = (x) => x.title.toLowerCase() + '|' + x.steps.map((c) => c.root + c.quality + (c.bass ?? '')).join(',');
  const existing = new Map(songs.filter((x) => x.source === 'ireal').map((x) => [key(x), x]));
  let added = 0, updated = 0, truncated = 0;
  const batch = [];
  for (const f of found) {
    let st = f.chords;
    if (st.length > maxSteps()) { st = st.slice(0, maxSteps()); truncated++; }
    const song = { title: f.title, composer: f.composer, style: f.style, key: f.key, source: 'ireal', playlists: f.playlists, order: f.order || {}, steps: st, updated: Date.now() };
    const old = existing.get(key(song));
    if (old) {
      old.playlists = [...new Set([...(old.playlists || []), ...song.playlists])].filter((l) => !isMainList(l));
      old.order = { ...(old.order || {}), ...song.order };
      batch.push(old); updated++;
    } else {
      song.id = uid();
      songs.push(song); batch.push(song); added++;
    }
  }
  await putSongs(batch);
  libFilter = 'ireal';
  renderLibrary();
  $('importResult').textContent = `Imported ${added} new song${added === 1 ? '' : 's'}` + (updated ? `, ${updated} already in your library` : '') +
    (playlists.length ? ` (playlists: ${playlists.join(', ')})` : '') + '.' + (truncated ? ` ${truncated} very long chart${truncated > 1 ? 's were' : ' was'} shortened to ${maxSteps()} chords.` : '');
  $('importText').value = '';
}
$('importGo').addEventListener('click', () => doImport($('importText').value));

// Songs shared into Drone Tilt from iReal Pro (Android's Share menu), or iReal links opened in it.
window.__droneTiltCheckImport = async () => {
  let text = null;
  try { text = window.DroneTiltNative?.takePending?.(); } catch {}
  if (!text || NO_IREAL) return;
  await songsReady;
  document.querySelector('.tabs button[data-tab=chords]').click();
  if (isRandom()) setMode('song');
  await showSongList();
  $('importPanel').hidden = false;
  await doImport(text);
};
// A visible way in: the iReal Pro button opens the iReal songs (and the import panel if there are none).
$('irealBtn').hidden = true; // importing lives in the song list now
$('irealBtn').addEventListener('click', async () => {
  await songsReady;
  libFilter = 'ireal';
  renderLibrary();
  $('importPanel').hidden = songs.some((x) => x.source === 'ireal');
  showSongList();
});
$('importFile').addEventListener('change', async (e) => { const f = e.target.files[0]; if (f) doImport(await f.text()); e.target.value = ''; });

// ---------- Settings ----------
function renderGestureMap() {
  const opts = (sel) => GESTURES.map((g) => `<option value="${g.id}" ${g.id === sel ? 'selected' : ''}>${g.name}</option>`).join('');
  $('gestureMap').innerHTML = ACTIONS.map((a) => `
    <label class="gesture-row"><span>${a.name}</span><select data-action="${a.id}">${opts(state.gestures[a.id])}</select></label>`).join('');
  const used = Object.values(state.gestures).filter((g) => g !== 'none');
  const dup = used.find((g, i) => used.indexOf(g) !== i);
  $('gestureWarn').textContent = dup ? `“${gestureName(dup)}” is set for two actions — only the first will work.` : '';
  renderHudLabels();
}
$('gestureMap').addEventListener('change', (e) => {
  const s = e.target.closest('select[data-action]');
  if (!s) return;
  state.gestures[s.dataset.action] = s.value;
  applyTrackerSettings();
  renderGestureMap();
  save();
});

function renderPresetList() {
  $('presetList').innerHTML = GROUPS.map((g) => {
    const list = AVAILABLE.filter((p) => p.group === g);
    if (!list.length) return '';
    return `<h4 class="group-head">${g}</h4><ul class="presets">${list.map((p) => `
      <li><button class="preset" data-id="${p.id}" aria-pressed="${p.id === state.presetId}">
        <span class="swatch" style="background:${p.hue}"></span>
        <span class="name">${p.name}</span><span class="desc">${p.desc}</span></button>
</li>`).join('')}</ul>`;
  }).join('');
}
$('presetList').addEventListener('click', (e) => {
  const fav = e.target.closest('[data-fav]');
  if (fav) {
    const id = fav.dataset.fav;
    state.favorites = state.favorites.includes(id) ? state.favorites.filter((x) => x !== id) : [...state.favorites, id];
    save();
    renderPresetList();
    return;
  }
  const b = e.target.closest('.preset');
  if (!b) return;
  choosePreset(b.dataset.id);
  if (!engine.playing) startDrone();
});

function bindSlider(id, key, apply, fmt) {
  const input = $(id);
  input.value = state[key];
  const out = $(id + 'Out');
  const show = () => out && fmt && (out.textContent = fmt(state[key]));
  show();
  input.addEventListener('input', () => { state[key] = Number(input.value); apply(state[key]); show(); save(); });
}
const pct = (v) => `${Math.round(v * 100)}%`;
bindSlider('volume', 'volume', (v) => engine.setVolume(v), pct);
bindSlider('glide', 'glide', (v) => engine.setGlide(v), (v) => `${v.toFixed(2)} s`);
bindSlider('reverb', 'reverb', (v) => engine.setReverb(v), pct);
bindSlider('blend', 'blend', (v) => (engine.crossfade = v), (v) => `${v} s`);
bindSlider('ambVolume', 'ambVolume', (v) => setAmbVolume(v), pct);
bindSlider('turnSpeed', 'turnSpeed', () => {}, (v) => `${v} dB/s`);
bindSlider('nodAmount', 'nodAmount', () => { applyTrackerSettings(); renderHudLabels(); }, (v) => `about ${Math.round(v * 20)}°`);
bindSlider('tiltDeg', 'tiltDeg', applyTrackerSettings, (v) => `${v}°`);
bindSlider('tiltHold', 'tiltHold', applyTrackerSettings, (v) => `${v.toFixed(1)} s`);
bindSlider('hold', 'hold', applyTrackerSettings, (v) => `${v.toFixed(1)} s`);
bindSlider('fadeLen', 'fadeLen', () => {}, (v) => `${v} s`);
$('turnToggle').checked = state.turnVolume;
function setTurnVolume(on) {
  state.turnVolume = on;
  $('turnToggle').checked = on;
  $('volX').classList.toggle('off', !on);
  applyTrackerSettings(); renderHudLabels(); save();
}
$('turnToggle').addEventListener('change', (e) => setTurnVolume(e.target.checked));
$('moveHoldToggle').checked = state.holdOnMove !== false;
$('moveHoldToggle').addEventListener('change', (e) => { state.holdOnMove = e.target.checked; if (!e.target.checked) phoneHold = null; save(); });
// The X above the volume bar switches head-turn volume off; the bar itself is a slider.
$('volX').classList.toggle('off', !state.turnVolume);
$('volX').addEventListener('click', (e) => {
  e.stopPropagation();
  setTurnVolume(!state.turnVolume);
  flashReadout(state.turnVolume ? 'Head-turn volume on' : 'Head-turn volume off — drag the bar to set the volume');
});
{
  const meter = $('volMeter');
  let drag = null;
  const setDb = (db) => { perfDb = Math.max(-24, Math.min(6, Math.round(db * 2) / 2)); engine.setPerfDb(perfDb); renderVolume(); };
  meter.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    meter.setPointerCapture(e.pointerId);
    drag = { y: e.clientY, db: perfDb, h: meter.getBoundingClientRect().height || 150 };
  });
  meter.addEventListener('pointermove', (e) => {
    if (!drag || !meter.hasPointerCapture(e.pointerId)) return;
    setDb(drag.db + ((drag.y - e.clientY) / drag.h) * 30); // the dial's height = the whole range
  });
  const end = () => { drag = null; };
  meter.addEventListener('pointerup', end);
  meter.addEventListener('pointercancel', end);
  meter.addEventListener('click', (e) => e.stopPropagation());
  meter.addEventListener('keydown', (e) => {
    const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
    if (!d) return;
    e.preventDefault(); e.stopPropagation();
    setDb(perfDb + d);
  });
}
// Next chord display on/off.
// Web edition: chords can be typed right on the Play screen, and the ambience sits under the box.
// "Play these" is greyed out once pressed, until the chords in the box change; the box is greyed
// out while random chords are on.
function syncPlayType() {
  if (!WEB) return;
  const rnd = isRandom();
  const text = $('playChords').value.trim();
  $('playChords').disabled = rnd;
  $('playChords').placeholder = rnd ? 'Turn off random chords to enter chords here' : 'Type chords, e.g. Dm9 G7b13 Cmaj9';
  $('playChordsGo').disabled = rnd || !text || text === lastTypedPlayed;
  $('playTypeForm').classList.toggle('off', rnd);
}
if (WEB) {
  document.body.classList.add('web-edition');
  $('playExtras').hidden = false;
  $('playChords').addEventListener('input', syncPlayType);
  syncPlayType();
  $('playTypeForm').addEventListener('submit', (e) => {
    e.preventDefault();
    if (isRandom()) return;
    const text = $('playChords').value.trim();
    if (!text) return flashReadout('Type some chords first, e.g. Dm9 G7b13 Cmaj9');
    const { chords, errors } = parseProgression(text);
    if (chords.length < 1) return flashReadout(`Couldn’t read: ${errors.join(' ')}`, 3000);
    const list = chords.slice(0, maxSteps());
    if (list.length === 1) list.push({ ...list[0] }); // a song needs at least two steps
    state.song = newSong(list);
    state.song.title = 'Typed chords';
    if (isRandom()) setMode('song');
    current = 0; state.selected = 0;
    recompute();
    renderPlay(true);
    $('playChords').blur();
    lastTypedPlayed = text;
    syncPlayType();
    flashReadout(errors.length ? `Playing ${chords.length} chords — couldn’t read: ${errors.join(' ')}` : `Playing ${chords.length} chord${chords.length === 1 ? '' : 's'}`, 2500);
  });
}
if (state.showStaff == null) state.showStaff = WEB; // on by default in the web edition
$('showChordsSwitch').hidden = !WEB;
$('showChords').addEventListener('change', (e) => { state.showStaff = e.target.checked; applyStaff(); save(); });
applyStaff();
// Save chords: up to the last 20 chords played, written out as a PDF.
$('saveChords').addEventListener('click', async () => {
  if (!staffItems.length) return flashReadout('Play some chords first — they’ll be written out here');
  const btn = $('saveChords');
  btn.disabled = true;
  try {
    const { makeChordsPdf } = await import('./chordsheet.js');
    const now = new Date();
    const title = isRandom() ? 'Random chords' : (state.song?.title || 'Chords');
    const subtitle = `${staffItems.length} chord${staffItems.length === 1 ? '' : 's'} · ${presetById(state.presetId).name} · ${now.toLocaleDateString()} ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    const pdf = await makeChordsPdf(staffItems, title, subtitle);
    const safe = title.replace(/[^\w -]+/g, '').trim().replace(/\s+/g, '-') || 'chords';
    const name = `DroneTilt-${safe}-${now.toISOString().slice(0, 16).replace(/[:T]/g, '-')}.pdf`;
    if (window.DroneTiltNative?.savePdf) {
      // Phone app: saved to Downloads and opened in the PDF viewer.
      let bin = '';
      for (let i = 0; i < pdf.length; i += 0x8000) bin += String.fromCharCode.apply(null, pdf.subarray(i, i + 0x8000));
      const r = window.DroneTiltNative.savePdf(btoa(bin), name);
      flashReadout(r === 'ok:downloads' ? 'Chords saved to Downloads › Drone Tilt' : r === 'ok:opened' ? 'Chords ready' : 'Couldn’t save the chords: ' + (r || 'unknown problem'), 3000);
    } else {
      // Browser: download it, and open it in a new tab where the browser allows.
      const url = URL.createObjectURL(new Blob([pdf], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url; a.download = name;
      document.body.append(a); a.click(); a.remove();
      try { window.open(url, '_blank'); } catch {}
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      flashReadout('Chords saved as a PDF', 2500);
      tip?.goodMoment();
    }
  } catch (e) {
    console.warn(e);
    flashReadout('Couldn’t make the PDF: ' + (e?.message || e), 3000);
  }
  btn.disabled = false;
});
$('nextToggle').checked = state.showNext !== false;
document.body.classList.toggle('hide-next', state.showNext === false);
$('nextToggle').addEventListener('change', (e) => { state.showNext = e.target.checked; document.body.classList.toggle('hide-next', !state.showNext); save(); });
$('ambPause').checked = state.ambPause;
$('ambPause').addEventListener('change', (e) => { state.ambPause = e.target.checked; save(); });
$('wander').value = String(state.wander);
$('wander').addEventListener('change', (e) => { state.wander = Number(e.target.value); save(); });
$('lightToggle').checked = state.light;
$('lightToggle').addEventListener('change', (e) => { state.light = e.target.checked; engine.setLight(state.light); save(); });

// ---------- Full-screen mode ----------
const visuals = new Visuals($('viz'));
let immAnalyser = null;
function visualTheme() {
  const p = presetById(state.presetId);
  const amb = state.ambVolume > 0.001 ? ((state.ambience === 'rotate' || state.ambience === 'drift') ? ambPlayingId : state.ambience) : 'off';
  return { group: p.group, hue: p.hue, ambience: amb };
}
// Chord view: what's sounding now and what's next, for the full-screen picture.
function chordViewData() {
  const pcsOf = (v) => (v ? [v.bass, ...v.upper].map((m) => m % 12) : []);
  let next;
  if (isRandom()) next = rand.next ? { step: rand.next.step, v: rand.next.voicing } : null;
  else {
    const n = active().length;
    const i = state.loop ? (current + 1) % n : current + 1;
    next = i < n ? { step: active()[i], v: voicings[i] } : null;
  }
  const s = curStep();
  return { now: pcsOf(liveVoicing), next: next ? pcsOf(next.v) : [], nowName: s ? stepShortText(s) : '', nextName: next ? stepShortText(next.step) : '' };
}
function refreshChordView() {
  if ($('immersive').hidden || !visuals.chordMode) return;
  const d = chordViewData();
  visuals.setChords(d.now, d.next);
  const el = $('immNow');
  if (el.textContent !== d.nowName) {
    el.classList.add('changing');
    setTimeout(() => { el.textContent = d.nowName; el.classList.remove('changing'); }, 350);
  }
  $('immNext').textContent = d.nextName ? `next · ${d.nextName}` : '';
}
function openImmersive(chordMode = false) {
  visuals.chordMode = chordMode;
  $('immersive').classList.toggle('chord-mode', chordMode);
  $('immNow').textContent = '';
  if (engine.ctx && !immAnalyser) {
    immAnalyser = engine.ctx.createAnalyser();
    immAnalyser.fftSize = 1024;
    engine.master.connect(immAnalyser);
  }
  $('immersive').hidden = false;
  // On a computer (or anywhere the browser allows it), fill the whole screen.
  try { const r = document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); r?.catch?.(() => {}); } catch {}
  const k = 70 / 2.6; // nod threshold lines on the same scale as the dot
  for (const [id, y] of [['immThreshT', 100 - k], ['immThreshB', 100 + k]]) { $(id).setAttribute('y1', y); $(id).setAttribute('y2', y); }
  visuals.start({ ...visualTheme(), analyser: immAnalyser });
  refreshChordView();
}
function closeImmersive() {
  if ($('immersive').hidden) return;
  $('immersive').hidden = true;
  visuals.stop();
  if (document.fullscreenElement) document.exitFullscreen?.().catch?.(() => {});
}
// Leaving full screen with the browser's own Esc also leaves the visualizer.
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) closeImmersive(); });
// Keyboard (computers): Space or → = next chord, ← = previous, Esc = back to the main page.
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  // Leave the keys alone while typing; switches and buttons don't keep Space for themselves.
  const t = e.target;
  if (t.closest?.('textarea, select, [contenteditable]')) return;
  if (t.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'range'].includes(t.type)) return;
  if (t.tagName === 'INPUT' && t.type === 'range' && e.key !== ' ' && e.key !== 'Escape') return;
  if (e.key === 'Escape') {
    if (!$('immersive').hidden) { e.preventDefault(); closeImmersive(); }
    else if (document.body.classList.contains('sound-open')) closeSounds();
    else document.querySelectorAll('.overlay:not([hidden])').forEach((o) => (o.hidden = true));
    return;
  }
  if (e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); runAction('next'); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); runAction('prev'); }
});
$('fullBtn').addEventListener('click', () => openImmersive(false));
$('chordViewBtn').addEventListener('click', () => openImmersive(true));
$('immersive').addEventListener('click', closeImmersive); // tap anywhere to leave
const refreshVisuals = () => { if (!$('immersive').hidden) visuals.set(visualTheme()); };

// ---------- Info & manual ----------
$('infoBtn').addEventListener('click', () => {
  const g = Object.fromEntries(Object.entries(state.gestures).map(([a, id]) => [a, id === 'none' ? '(not set)' : gestureName(id)]));
  $('infoBody').innerHTML = quickGuide(g, LITE);
  openOverlay('infoOverlay');
});
$('manual').innerHTML = MANUAL;
$('versionLabel').textContent = `Drone Tilt${LITE ? ' Lite' : WEB ? ' Web' : ''} version ${VERSION}`;
$('brand').innerHTML = `<i aria-hidden="true"></i>Drone Tilt${LITE ? ' Lite' : WEB ? ' Web' : ''}<span class="v">v${VERSION}</span>`;
$('editionNote').textContent = LITE ? 'This is the free Lite edition: one sound (Junkyard Metal), up to 5 chords, and no iReal Pro import. The full version unlocks 29 sounds, songs of up to 128 chords, and iReal Pro import.'
  : WEB ? 'This is the free web edition: 10 sounds and songs of up to 12 chords. The Drone Tilt app has 29 sounds, songs of up to 128 chords and iReal Pro import — see paulmcevoyguitars.com.' : '';

// ---------- Tabs ----------
document.querySelector('.tabs').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-tab]');
  if (!b) return;
  document.querySelectorAll('.tabs button').forEach((t) => t.setAttribute('aria-selected', String(t === b)));
  document.querySelectorAll('.view').forEach((v) => (v.hidden = v.dataset.view !== b.dataset.tab));
  $('app').scrollTop = 0;
  if (b.dataset.tab === 'play') { renderPlay(false); centerWheel(false); }
  midiUi?.onTab(b.dataset.tab);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    engine.suspend();
    tracker.pauseCamera(); // let go of the camera in the background…
  } else {
    engine.wake();
    window.__droneTiltCheckImport();
    tracker.resumeCamera(); // …and take it back on return
    if (trackingWanted && !tracker.running) { retryCount = 0; startTracking(); } // e.g. back from turning on the permission
  }
});
// Any touch also wakes the audio if Android paused it.
document.addEventListener('pointerdown', () => engine.wake(), { passive: true });
setInterval(() => engine.wake(), 2000);

// Test hooks (only in development builds).
if (import.meta.env.DEV) window.__dt = { drawFace, engine, state, updateHud, runAction, choosePreset, tracker, get midi() { return midiUi; } };

// ---------- Boot ----------
buildPickers();
loadUserSounds(false);
renderMode();
applyTrackerSettings();
$('modeSeg').hidden = LITE;
$('randSwitch').hidden = true; // the Song / Random buttons do this now
$('playModeSeg').hidden = LITE;
setTimeout(() => window.__droneTiltCheckImport(), 800);
if (isRandom()) startRandom();
renderWheel(false);
showSoundName();
renderPresetList();
renderGestureMap();
renderVolume();
$('hud').classList.add('inactive');
recompute();
requestAnimationFrame(() => centerWheel(false));
window.__dtBooted = true; // the start-up check in index.html stays quiet
$('bootSplash')?.remove();

// miditilt: head and hands as MIDI (not in Lite).
if (LITE) $('midiTab').hidden = true;
else {
  try {
    midiUi = setupMidi({
      engine, tracker, state, save,
      onApp: (a) => (a === 'play' ? toggleDrone() : runAction(a)),
      toggleCamera, cameraOn: () => trackingWanted
    });
  } catch (err) { console.warn('miditilt could not start', err); $('midiTab').hidden = true; }
}

// Swipe down from the top of the songs screens to go back to the main (Play) screen.
function swipeDownHome(el, scroller, onSwipe) {
  let y0 = null, x0 = 0, top = false;
  el.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) { y0 = null; return; }
    y0 = e.touches[0].clientY; x0 = e.touches[0].clientX;
    top = scroller().scrollTop <= 2; // only when already scrolled to the top
  }, { passive: true });
  el.addEventListener('touchend', (e) => {
    if (y0 == null || !top) return;
    const t = e.changedTouches[0];
    const dy = t.clientY - y0, dx = Math.abs(t.clientX - x0);
    y0 = null;
    if (dy > 90 && dx < dy * 0.6 && !e.target.closest('input[type=range], select, textarea')) onSwipe();
  }, { passive: true });
}
const goPlay = () => document.querySelector('.tabs button[data-tab=play]').click();
swipeDownHome($('view-chords'), () => $('app'), goPlay);

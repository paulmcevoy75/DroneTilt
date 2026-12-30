# Drone Tilt

Drone chords you play with your head while your hands stay on your instrument. Nod or tilt to change
chord, turn your head to change the volume. Face and hand tracking run on the device; nothing is
sent anywhere. Made by Paul McEvoy, guitar maker — [paulmcevoyguitars.com](https://paulmcevoyguitars.com).

- **Web edition (free):** [paulmcevoyguitars.com/drone-tilt](https://paulmcevoyguitars.com/drone-tilt/)
- **Android app:** built from the `android/` folder (see below)

## Licence and credits
Drone Tilt's own code is released under the **GNU General Public License v3.0** (see `LICENSE`).
It uses: Google MediaPipe Tasks Vision and the Face/Hand Landmarker models (Apache 2.0), Capacitor and
the Keep Awake plugin (MIT), Inter Tight, JetBrains Mono and Noto Music fonts (SIL Open Font License 1.1).
Texts read in the ambiences (Melville, Verlaine, Pushkin) are in the public domain.
See the About screen in the app for the voice credits.

---

## Building it (needs Node.js 22+)
```
npm install
npm run dev            # try it in the browser
npm run build:web      # free web edition -> dist-web/drone-tilt
npm run sync:android   # build and copy into android/, then open android/ in Android Studio
```
In Android Studio, use Gradle JDK 21. The "preview" build type makes a test app ("Drone Tilt Test")
signed with the standard debug key.

**Not included:** the two spoken-poem recordings (French Verlaine and Russian Pushkin) use
synthetic voices whose licences don't allow sharing, so `public/sounds/poesie.mp3` and
`public/sounds/pushkin.mp3` are left out and those two ambiences stay silent in builds from this copy.

## Layout
```
android/              Android Studio project (open this)
src/main.js           interface and app wiring
src/audio.js          drone engine (layers, blending, bass, tone, pause/fade)
src/synth.js          voices: sustained, piano, felt piano, flamenco guitar
src/presets.js        the 25 sounds
src/ambience.js       background ambiences and the numbers station
src/headtracker.js    camera face tracking and gestures
src/chords.js         chord types and parser   src/scales.js  scales
src/steps.js          chords / note sets / scales   src/voicing.js  voice leading
src/ireal.js          iReal Pro import            src/manual.js  in-app guide
```

## miditilt (MIDI) — version 3.12

The **miditilt** tab sends MIDI from head and hand movements (notes, CC, pitch bend, program
changes, transport). Code: `src/midi.js` (output + mapping engine + presets), `src/hands.js`
(hand measurements), `src/miditilt-ui.js` (the screen). The Android app sends through
`android.media.midi` via `DroneTiltNative.midiList / midiOpen / midiStatus / midiSend / midiClose`
in `MainActivity.java`; browsers use Web MIDI (Chrome / Edge).

Hand tracking uses MediaPipe's `hand_landmarker.task`. By default it is downloaded from Google
the first time (about 8 MB, then cached). To build it into the app so it works offline, download
https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task
and put it in `public/models/` next to `face_landmarker.task` before building.

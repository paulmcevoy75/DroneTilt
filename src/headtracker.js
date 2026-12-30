// Head and face gesture tracking from the front camera.
//
// MediaPipe Face Landmarker gives 478 points on the face. From a handful of
// them we measure, relative to the player's own "level" position:
//   tilt  (roll)  — angle of the line through the outer eye corners
//   nod   (pitch) — how far the nose tip sits between the eye line and chin
//   turn  (yaw)   — how far the nose tip sits left/right of the eyes' midpoint
//   blink         — eye opening (lid gap ÷ eye width)
//   mouth         — lip gap ÷ mouth width
// and turn those into gesture events: nod forward / back, quick tilt left /
// right, held tilt left / right, triple blink, open mouth.
import { FaceLandmarker, HandLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

const LOCAL_WASM = new URL('./mediapipe/wasm', document.baseURI).href;
const CDN_WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.0.1/wasm';
const LOCAL_MODEL = new URL('./models/face_landmarker.task', document.baseURI).href;
const REMOTE_MODEL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

// Hands (miditilt): a copy in the app if one was added to public/models, otherwise Google's.
const LOCAL_HAND_MODEL = new URL('./models/hand_landmarker.task', document.baseURI).href;
const REMOTE_HAND_MODEL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

const R_EYE_OUT = 33, L_EYE_OUT = 263, R_EYE_IN = 133, L_EYE_IN = 362;
const R_LID_UP = 159, R_LID_DN = 145, L_LID_UP = 386, L_LID_DN = 374;
const FOREHEAD = 10;
// 3D helpers
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const scale3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm3 = (a) => { const n = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / n, a[1] / n, a[2] / n]; };
const ROLL_SIGN = 1, NOD_SIGN = -1, TURN_SIGN = -1;
const NOSE = 1, CHIN = 152, LIP_UP = 13, LIP_DN = 14, MOUTH_R = 78, MOUTH_L = 308;

export const GESTURES = [
  { id: 'none', name: 'Off' },
  { id: 'nodForward', name: 'Nod forward' },
  { id: 'nodBack', name: 'Nod back' },
  { id: 'tiltRight', name: 'Tilt right' },
  { id: 'tiltLeft', name: 'Tilt left' },
  { id: 'tiltRightQuick', name: 'Quick tilt right' },
  { id: 'tiltLeftQuick', name: 'Quick tilt left' },
  { id: 'tiltRightHold', name: 'Long tilt right' },
  { id: 'tiltLeftHold', name: 'Long tilt left' },
  { id: 'mouthOpen', name: 'Open mouth' }
];

function trackErr(kind, message) {
  const e = new Error(message);
  e.kind = kind;
  return e;
}

// Try a few ways of opening the front camera: if the phone says the camera is
// busy, wait and retry; if it can't do the exact settings, ask for less.
async function openCamera(onBusy) {
  const tries = [
    { video: { facingMode: 'user', width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 15 } }, audio: false },
    { video: { facingMode: 'user' }, audio: false },
    { video: true, audio: false }
  ];
  let last;
  for (const c of tries) {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia(c);
        stream.__constraints = c;
        return stream;
      } catch (err) {
        last = err;
        if (err.name === 'NotAllowedError' || err.name === 'SecurityError') throw err; // permission: no point retrying
        if (err.name === 'NotReadableError' || err.name === 'AbortError') {
          onBusy?.();
          await new Promise((r) => setTimeout(r, 700 * (attempt + 1))); // camera busy: wait, then try again
          continue;
        }
        break; // settings not supported: try the next, simpler request
      }
    }
  }
  throw last;
}

/** Plain-language explanation of why tracking couldn't start. */
export function describeError(err) {
  const name = err?.name;
  if (name === 'NotAllowedError' || name === 'SecurityError') return {
    short: 'Camera blocked',
    long: 'Camera permission is off for Drone Tilt. Turn it on in the phone’s Settings → Apps → Drone Tilt → Permissions → Camera, then tap the camera button.'
  };
  if (name === 'NotReadableError' || name === 'AbortError') return {
    short: 'Camera busy',
    long: 'Another app is holding the camera. Close any camera, video-call or flashlight apps (or restart the phone), then tap the camera button.'
  };
  if (name === 'NotFoundError' || name === 'OverconstrainedError' || err?.kind === 'nocamera') return {
    short: 'No camera',
    long: 'The front camera could not be found.'
  };
  if (err?.kind === 'model') return { short: 'Tracking failed', long: err.message + ' Tap the camera button to try again.' };
  return { short: 'Camera problem', long: (err?.message || String(err)) + ' Tap the camera button to try again.' };
}

const wrap = (deg) => ((deg % 360) + 540) % 360 - 180;

const stopStream = (s) => s?.getTracks().forEach((t) => t.stop());

export class HeadTracker {
  constructor({ onGesture, onSignals, onStatus, onFace }) {
    this.onGesture = onGesture;
    this.onSignals = onSignals;
    this.onStatus = onStatus;
    this.onFace = onFace;
    // Sensitivities
    this.tiltDeg = 14;
    this.nodAmount = 0.5; // fraction of the nod scale (~20°) needed
    this.holdMs = 1200; // pause after any gesture
    this.tiltHoldMs = 1300; // how long a held tilt takes
    this.quickMs = 650; // a quick tilt must return within this time
    this.wantBlinks = true;
    this.wantMouth = false;
    this.intervalMs = 80;

    this.running = false;
    this.gen = 0; // goes up on every stop()
    this.needsLevel = true;
    this.faceFrames = 0;
    this.lastChange = -Infinity;
    this.lastVideoTime = -1;
    this.lastDetect = 0;
    this.lastFrameAt = 0;
    this.lastKick = 0;
    this.s = null; // smoothed signals
    this.neutral = null;
    this.tilt = { side: 0, since: 0, fired: false };
    this.errorRun = 0;
    this.nodArmed = true;
    this.blinks = [];
    this.eyeClosed = false;
    this.earOpen = null;
    this.mouthArmed = true;
    this.mouthSince = 0;
    // miditilt
    this.wantFace = true;
    this.wantHands = false;
    this.onHands = null; // (result, now) for each hand frame
    this.handLandmarker = null;
    this.handsLoading = null;
    this.lastHand = 0;
    this.faceTurn = true;
  }

  /** Load hand tracking (once). Resolves to true when it's ready. */
  ensureHands() {
    if (this.handLandmarker) return Promise.resolve(true);
    if (this.handsLoading) return this.handsLoading;
    if (performance.now() - (this.handsFailedAt || -1e9) < 20000) return Promise.resolve(false); // failed just now
    this.handsLoading = (async () => {
      let firstErr;
      for (const [wasm, model] of [[LOCAL_WASM, LOCAL_HAND_MODEL], [LOCAL_WASM, REMOTE_HAND_MODEL], [CDN_WASM, REMOTE_HAND_MODEL]]) {
        for (const delegate of ['GPU', 'CPU']) {
          try {
            const files = await FilesetResolver.forVisionTasks(wasm);
            this.handLandmarker = await HandLandmarker.createFromOptions(files, {
              baseOptions: { modelAssetPath: model, delegate },
              runningMode: 'VIDEO',
              numHands: 2,
              minHandDetectionConfidence: 0.5,
              minHandPresenceConfidence: 0.5,
              minTrackingConfidence: 0.4
            });
            return true;
          } catch (err) { firstErr = firstErr || err; }
        }
      }
      console.warn('Hand tracking load failed', firstErr);
      this.handsLoading = null;
      this.handsFailedAt = performance.now();
      return false;
    })();
    return this.handsLoading;
  }

  /** Starts tracking; resolves false if stop() was called while it was starting. */
  async start(video) {
    const gen = this.gen;
    this.video = video;
    this.onStatus('Starting camera…');
    if (!navigator.mediaDevices?.getUserMedia) throw trackErr('nocamera', 'This device does not allow camera access here.');
    const stream = await openCamera(() => this.onStatus('Camera busy — retrying…'));
    // Turned off (or off and on again) while the camera was opening: let this camera go.
    if (gen !== this.gen) { stopStream(stream); return false; }
    this.stream = stream;
    this.constraints = stream.__constraints;
    video.srcObject = stream;
    video.muted = true;
    video.playsInline = true;
    await video.play();
    if (!this.landmarker) {
      this.onStatus('Loading face tracking…');
      this.landmarker = await this.createLandmarker();
    }
    if (gen !== this.gen) { if (this.stream === stream) this.stream = null; stopStream(stream); return false; }
    this.paused = false;
    this.running = true;
    this.relevel();
    this.lastFrameAt = performance.now();
    this.onStatus('Finding your face…');
    this.loop();
    return true;
  }

  /** A camera opened while tracking was turned off (or the app went to the background) must not stay on. */
  adoptStream(stream, gen) {
    if (gen !== this.gen || !this.running || this.paused) { stopStream(stream); return false; }
    this.stream = stream;
    this.video.srcObject = stream;
    return true;
  }

  /** Let go of the camera while the app is in the background … */
  pauseCamera() {
    if (!this.running || this.paused) return;
    this.paused = true;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
  }

  /** … and take it back when the app returns. */
  async resumeCamera() {
    if (!this.running || !this.paused) return;
    this.paused = false;
    const gen = this.gen;
    try {
      if (!this.adoptStream(await openCamera(), gen)) return;
      await this.video.play();
      this.lastFrameAt = performance.now();
      this.relevel();
    } catch (err) {
      this.onStatus(describeError(err).short);
    }
  }

  async createLandmarker() {
    const attempts = [[LOCAL_WASM, LOCAL_MODEL], [LOCAL_WASM, REMOTE_MODEL], [CDN_WASM, REMOTE_MODEL]];
    let firstErr;
    for (const [wasm, model] of attempts) {
      for (const delegate of ['GPU', 'CPU']) {
        try {
          const files = await FilesetResolver.forVisionTasks(wasm);
          return await FaceLandmarker.createFromOptions(files, {
            baseOptions: { modelAssetPath: model, delegate },
            runningMode: 'VIDEO',
            numFaces: 1,
            // A little more forgiving, so a face seen from the side keeps being tracked.
            minFaceDetectionConfidence: 0.3,
            minFacePresenceConfidence: 0.3,
            minTrackingConfidence: 0.3,
            outputFaceBlendshapes: false,
            outputFacialTransformationMatrixes: false
          });
        } catch (err) {
          firstErr = firstErr || err;
        }
      }
    }
    console.warn('Face tracking load failed', firstErr);
    const why = firstErr?.message || (firstErr?.type ? `couldn't load a file (${firstErr.type})` : String(firstErr || 'unknown'));
    throw trackErr('model', 'Face tracking could not start: ' + why + '.');
  }

  loop = () => {
    if (!this.running) return;
    const v = this.video;
    const now = performance.now();
    // Blinks are quick, so look more often when triple-blink is in use.
    const interval = this.wantBlinks ? Math.min(this.intervalMs, 55) : this.intervalMs;
    const hands = this.wantHands && this.handLandmarker;
    // Face and hands take turns, one model per animation frame, so neither stalls the other.
    const handDue = hands && v.readyState >= 2 && now - this.lastHand > (this.wantFace ? 66 : 40) && (!this.wantFace || !this.faceTurn);
    if (handDue) {
      this.lastHand = now;
      this.lastFrameAt = now;
      this.faceTurn = true;
      try { this.onHands?.(this.handLandmarker.detectForVideo(v, now), now); } catch (err) { console.warn(err); }
    } else if (this.wantFace && !this.rebuilding && this.landmarker && v.readyState >= 2 && v.currentTime !== this.lastVideoTime && now - this.lastDetect > interval) {
      this.lastVideoTime = v.currentTime;
      this.lastDetect = now;
      this.lastFrameAt = now;
      this.faceTurn = false;
      try {
        this.process(this.landmarker.detectForVideo(v, now));
        this.errorRun = 0;
      } catch (err) {
        console.warn(err);
        if (++this.errorRun > 25) this.rebuildTracker();
      }
    } else if (!this.wantFace) this.faceTurn = false;
    if (!this.paused && now - this.lastFrameAt > 1500 && now - this.lastKick > 1500) {
      this.lastKick = now;
      v.play().catch(() => {});
      if (now - this.lastFrameAt > 6000) this.restartCamera();
    }
    requestAnimationFrame(this.loop);
  };

  // If face tracking keeps failing while running, rebuild it and carry on.
  async rebuildTracker() {
    if (this.rebuilding) return;
    this.rebuilding = true;
    this.errorRun = 0;
    this.onStatus('Restarting tracking…');
    this.onSignals(null);
    try {
      try { this.landmarker?.close(); } catch {}
      this.landmarker = await this.createLandmarker();
    } catch (err) {
      console.warn('Rebuild failed; will try again', err);
    }
    this.rebuilding = false;
  }

  async restartCamera() {
    if (this.restarting || !this.running || this.paused) return;
    this.restarting = true;
    const gen = this.gen;
    try {
      this.stream?.getTracks().forEach((t) => t.stop());
      this.stream = null;
      const stream = await openCamera();
      if (this.adoptStream(stream, gen)) {
        await this.video.play();
        this.lastFrameAt = performance.now();
      }
    } catch (err) {
      console.warn('Camera restart failed', err);
    }
    this.restarting = false;
  }

  measure(face) {
    const w = this.video.videoWidth || 1;
    const h = this.video.videoHeight || 1;
    const P = (i) => ({ x: face[i].x * w, y: face[i].y * h });
    const r = P(R_EYE_OUT), l = P(L_EYE_OUT), nose = P(NOSE), chin = P(CHIN);
    const ex = (r.x + l.x) / 2, ey = (r.y + l.y) / 2;
    let ux = l.x - r.x, uy = l.y - r.y;
    const eyeDist = Math.hypot(ux, uy) || 1;
    ux /= eyeDist; uy /= eyeDist;
    let nx = -uy, ny = ux;
    const toChin = (chin.x - ex) * nx + (chin.y - ey) * ny;
    if (toChin < 0) { nx = -nx; ny = -ny; }
    const dChin = Math.abs(toChin) || 1;
    // Head pose in 3D, from rigid points (outer eye corners and forehead, with MediaPipe's
    // depth). Angles are measured against the "level" pose, in the head's own frame — so a
    // nod is a nod and a tilt is a tilt even when the phone sees you from the side.
    const P3 = (i) => [face[i].x * w, face[i].y * h, (face[i].z || 0) * w];
    const A = P3(R_EYE_OUT), B = P3(L_EYE_OUT), F = P3(FOREHEAD);
    const mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2];
    const X = norm3(sub3(B, A));
    let Y = sub3(F, mid);
    Y = norm3(sub3(Y, scale3(X, dot3(Y, X))));
    const Z = cross3(X, Y);
    const frame = [X, Y, Z];
    this.frame = frame;
    if (!this.ref) { if (this.levelLock && this.lockedRef) this.ref = this.lockedRef; else this.makeRef(frame); }
    // Where the "level" body axes are now: carried along with the head (head frame → level frame).
    const along = (c) => [c[0] * X[0] + c[1] * Y[0] + c[2] * Z[0], c[0] * X[1] + c[1] * Y[1] + c[2] * Z[1], c[0] * X[2] + c[1] * Y[2] + c[2] * Z[2]];
    const L = this.ref.axes, C = this.ref.inHead;
    const ax = along(C[0]), az = along(C[2]);
    const x = [dot3(ax, L[0]), dot3(ax, L[1]), dot3(ax, L[2])];
    const z = [dot3(az, L[0]), dot3(az, L[1]), dot3(az, L[2])];
    const DEG = 180 / Math.PI;
    const yaw = Math.atan2(z[0], z[2]) * DEG;
    const pitch = Math.atan2(z[1], Math.hypot(z[0], z[2])) * DEG;
    const rollDeg = Math.atan2(x[1], x[0]) * DEG;
    // Same units as before: roll in degrees (+ = right), nod 0.08 per 20° (smaller = head back),
    // turn 0.16 per 25° (+ = turned to the player's right).
    const roll = ROLL_SIGN * rollDeg;
    const nod = NOD_SIGN * (pitch / 20) * 0.08;
    const turn = TURN_SIGN * (yaw / 25) * 0.16;
    this.pose = { yaw, pitch, roll: rollDeg };
    const dist = (a, b) => Math.hypot(P(a).x - P(b).x, P(a).y - P(b).y);
    const ear = (dist(R_LID_UP, R_LID_DN) / dist(R_EYE_OUT, R_EYE_IN) + dist(L_LID_UP, L_LID_DN) / dist(L_EYE_OUT, L_EYE_IN)) / 2;
    const mar = dist(LIP_UP, LIP_DN) / (dist(MOUTH_R, MOUTH_L) || 1);
    return { roll, nod, turn, ear, mar, pts: { r, l, nose, chin, ex, ey, w, h } };
  }

  process(res) {
    const face = res.faceLandmarks?.[0];
    if (!face) {
      // No face: hold everything as it is. Forget any half-finished gesture so
      // a held tilt can't "complete" while the face is out of view.
      if (this.faceFrames > 0) {
        this.lostAt = performance.now();
        this.nodIntoLoss(this.lostAt);
      }
      this.nodTrail = [];
      this.faceFrames = 0;
      this.tilt = { side: 0, since: 0, fired: false };
      this.blinks = [];
      this.eyeClosed = false;
      this.onFace?.(null);
      this.onSignals(null);
      return;
    }
    const m = this.measure(face);
    const now = performance.now();
    if (!this.s || this.faceFrames === 0) {
      this.s = { roll: m.roll, nod: m.nod, turn: m.turn };
      this.backAt = now; // face just came (back) into view
    }
    this.faceFrames++;
    const a = 0.55;
    this.s.roll += wrap(m.roll - this.s.roll) * a;
    this.s.nod += (m.nod - this.s.nod) * a;
    this.s.turn += (m.turn - this.s.turn) * a;
    this.onFace?.(m.pts, face);

    if (this.needsLevel) {
      if (this.faceFrames >= 6) {
        this.setReference();
        this.needsLevel = false;
        this.onStatus('Tracking');
      } else {
        this.onSignals({ leveling: true, tilt: 0, nod: 0, turn: 0 });
        return;
      }
    }

    // Continuous levelling: while the head is near level, slowly follow it, so
    // gradual changes of posture are absorbed without anyone pressing "level".
    const dt = Math.min(0.3, (now - (this.lastProcess || now)) / 1000);
    this.lastProcess = now;
    if (!this.levelLock) this.followPosture(dt, now); // a locked level never drifts
    // Moved to stand off to the side (a big turn held still for 3 s, far more than a volume
    // turn)? Then that's where you are now: level is reset there.
    if (!this.levelLock) {
      const tn = (this.s.turn - this.neutral.turn) / 0.16;
      if (Math.abs(tn) > 1.6) {
        if (this.sideRef == null || Math.abs(tn - this.sideRef) > 0.15) { this.sideRef = tn; this.sideSince = now; }
        else if (now - this.sideSince > 3000) {
          this.setReference();
          this.turning = false; this.turnSince = 0;
          this.tilt = { side: 0, since: 0, fired: false };
          this.nodArmed = true;
          this.adopted = now; this.sideMoved = now;
          this.sideRef = null;
        }
      } else this.sideRef = null;
    }

    const tilt = wrap(this.s.roll - this.neutral.roll); // + = right
    const nod = (this.neutral.nod - this.s.nod) / 0.08; // + = back, ±1 ≈ 20°
    const turn = (this.s.turn - this.neutral.turn) / 0.16; // + = right, ±1 ≈ 25°
    const locked = now - this.lastChange < this.holdMs;
    const sig = { tilt, nod, turn, locked, hold: locked ? 1 - (now - this.lastChange) / this.holdMs : 0 };

    // Unstick: a huge angle held for a long time means the phone or player moved.
    if (!this.levelLock && (Math.abs(tilt) > 45 || Math.abs(nod) > 2.5)) {
      this.farSince = this.farSince || now;
      if (now - this.farSince > 2500) { this.calibrate(); sig.releveled = true; }
    } else this.farSince = 0;

    const settling = now - (this.backAt || 0) < 700;
    sig.settling = settling;
    // Turning the head (volume) holds the chord gestures until the head faces the front again.
    // Only a clear, deliberate turn locks: a small sideways drift while tilting or
    // nodding must never swallow the tilt or nod (that made the tilts feel dead).
    if (this.turnLock) {
      const busy = Math.abs(tilt) > this.tiltDeg * 0.6 || Math.abs(nod) > this.nodAmount * 0.6 || this.tilt.side;
      if (!this.turning) {
        if (Math.abs(turn) > 0.55 && !busy) {
          this.turnSince = this.turnSince || now;
          if (now - this.turnSince > 250) { this.turning = true; this.turnLockedAt = now; this.frontSince = 0; }
        } else this.turnSince = 0;
      } else {
        if (Math.abs(turn) < 0.38) {
          this.frontSince = this.frontSince || now;
          if (now - this.frontSince > 200) this.turning = false;
        } else this.frontSince = 0;
        // Safety: nobody holds a volume turn this long, so never stay locked.
        if (now - this.turnLockedAt > 12000) this.turning = false;
        if (!this.turning) this.turnSince = 0;
      }
    } else this.turning = false;
    sig.turnLock = this.turning;
    if (settling || this.turning) {
      this.nodTrail = [];
      // Whatever position the head comes back in doesn't count as a gesture:
      // it has to return toward level first.
      const side = tilt > this.tiltDeg ? 1 : tilt < -this.tiltDeg ? -1 : 0;
      this.tilt = { side, since: now, fired: !!side };
      if (Math.abs(nod) > this.nodAmount * 0.6) this.nodArmed = false;
      this.mouthArmed = false;
    } else {
      this.detectTilt(tilt, now, locked);
      this.detectNod(nod, now);
      this.detectBlinks(m.ear, now, locked);
      this.detectMouth(m.mar, now, locked);
    }

    sig.nodArmed = this.nodArmed;
    sig.tiltPhase = this.tilt.side ? Math.min(1, (now - this.tilt.since) / this.tiltHoldMs) * this.tilt.side : 0;
    if (this.adopted && now - this.adopted < 1500) sig.releveled = true;
    if (this.sideMoved && now - this.sideMoved < 2500) sig.sideMoved = true;
    this.onSignals(sig);
  }

  // soft: report the gesture, but only start the "pause after a change" if
  // something actually happened (so a plain tilt doesn't block a long tilt).
  followPosture(dt, now) {
    const n = this.neutral;
    const tiltNow = wrap(this.s.roll - n.roll);
    const nodNow = (n.nod - this.s.nod) / 0.08;
    const k = dt / 8; // about 8 seconds to settle onto a new near-level position
    if (Math.abs(tiltNow) < this.tiltDeg * 0.6) n.roll += tiltNow * k;
    if (Math.abs(nodNow) < this.nodAmount * 0.6) n.nod += (this.s.nod - n.nod) * k;
    // The turn centre follows only small drifts while facing roughly forward; a turn
    // held for volume must never become the new centre (facing forward would then
    // read as a turn the other way, and the volume would sink by itself).
    const turnNow = (this.s.turn - n.turn) / 0.16;
    if (Math.abs(turnNow) < 0.35) n.turn += (this.s.turn - n.turn) * (dt / 12);
    // A new position held steadily (e.g. leaning toward the music stand) becomes level.
    const away = Math.abs(tiltNow) > this.tiltDeg * 0.6 || Math.abs(nodNow) > this.nodAmount * 0.6;
    // A head held tilted past the line is a gesture (e.g. the long tilt that ends a
    // piece), never a new posture: don't learn it as level.
    if (Math.abs(tiltNow) > this.tiltDeg) { this.awaySince = 0; this.awayRef = null; return; }
    const moved = this.awayRef && (Math.abs(wrap(this.s.roll - this.awayRef.roll)) > 4 || Math.abs(this.s.nod - this.awayRef.nod) > 0.012);
    if (!away || moved) {
      this.awaySince = away ? now : 0;
      this.awayRef = away ? { roll: this.s.roll, nod: this.s.nod } : null;
    } else if (!this.awaySince) {
      this.awaySince = now;
      this.awayRef = { roll: this.s.roll, nod: this.s.nod };
    } else if (now - this.awaySince > 4500) {
      n.roll = this.s.roll;
      n.nod = this.s.nod;
      this.awaySince = 0;
      this.awayRef = null;
      this.tilt = { side: 0, since: 0, fired: false };
      this.nodArmed = true;
      this.adopted = now; // tell the screen
    }
  }

  fire(name, soft = false) {
    if (this.onGesture(name) !== false || !soft) this.lastChange = performance.now();
  }

  detectTilt(tilt, now, locked) {
    const t = this.tiltDeg;
    const side = tilt > t ? 1 : tilt < -t ? -1 : 0;
    const st = this.tilt;
    if (side && st.side !== side) {
      st.side = side;
      st.since = now;
      st.fired = false;
      // A plain tilt counts as soon as the head goes past the line.
      if (!locked) this.fire(side > 0 ? 'tiltRight' : 'tiltLeft', true);
    } else if (side && !st.fired && now - st.since > this.tiltHoldMs) {
      st.fired = true;
      if (!locked) this.fire(side > 0 ? 'tiltRightHold' : 'tiltLeftHold');
    } else if (!side && st.side && Math.abs(tilt) < t * 0.6) {
      if (!st.fired && now - st.since < this.quickMs && !locked) this.fire(st.side > 0 ? 'tiltRightQuick' : 'tiltLeftQuick');
      st.side = 0;
    }
  }

  // A nod counts every time the head goes past the line — even quick repeated nods — as long
  // as it came part of the way back in between. The only thing held back is the rebound: the
  // head swinging back the other way just after a nod doesn't count as the opposite nod.
  /**
   * A quick nod down often takes the eyes out of the camera's view before the nod has crossed the
   * line, so tracking loses the face just as the nod happens. If the head was clearly heading down
   * fast when the face was lost, that counts as a nod forward.
   */
  nodIntoLoss(now) {
    const trail = this.nodTrail || [];
    if (trail.length < 3 || !this.nodArmed) return;
    const th = this.nodAmount;
    const [tLast, last] = trail[trail.length - 1];
    if (now - tLast > 250) return; // the face had already been gone a while
    const early = trail.find(([t]) => tLast - t <= 200) || trail[0];
    const drop = early[1] - last; // how far the head went down in the last fifth of a second
    if (tLast - early[0] < 60 || last > -0.35 * th || drop < 0.35 * th) return; // only a quick drop counts
    if (now - this.lastChange < this.holdMs) return; // still in the pause after a change
    if (this.lastNodDir === 1 && now - this.lastNodAt < 700) return; // the bounce after a nod back
    this.nodArmed = false;
    this.nodCenterSince = 0;
    this.lastNodDir = -1;
    this.lastNodAt = now;
    this.fire('nodForward');
  }

  detectNod(nod, now) {
    // The last moments of the nod, in case the face is lost in the middle of a quick one.
    (this.nodTrail = this.nodTrail || []).push([now, nod]);
    while (this.nodTrail.length && now - this.nodTrail[0][0] > 600) this.nodTrail.shift();
    const th = this.nodAmount;
    const dir = nod > th ? 1 : nod < -th ? -1 : 0;
    // Past the line for two frames in a row: a single jumpy frame never counts.
    this.nodPast = dir && dir === this.nodPastDir ? this.nodPast + 1 : dir ? 1 : 0;
    this.nodPastDir = dir;
    if (this.nodArmed) {
      if (dir && this.nodPast >= 2) {
        const rebound = this.lastNodDir && dir !== this.lastNodDir && now - this.lastNodAt < 700;
        this.nodArmed = false;
        this.nodCenterSince = 0;
        if (!rebound) {
          this.lastNodDir = dir;
          this.lastNodAt = now;
          this.fire(dir < 0 ? 'nodForward' : 'nodBack');
        }
      }
    } else if (Math.abs(nod) < th * 0.6) {
      this.nodCenterSince = this.nodCenterSince || now;
      if (now - this.nodCenterSince > 60) this.nodArmed = true;
    } else this.nodCenterSince = 0;
  }

  detectBlinks(ear, now) {
    if (!this.wantBlinks) return;
    // Learn how open the eyes normally are.
    if (this.earOpen == null) this.earOpen = ear;
    if (!this.eyeClosed) this.earOpen += (ear - this.earOpen) * 0.03;
    const closed = ear < this.earOpen * 0.55;
    if (closed && !this.eyeClosed) this.eyeClosed = true;
    else if (!closed && this.eyeClosed && ear > this.earOpen * 0.75) {
      this.eyeClosed = false;
      this.blinks = this.blinks.filter((t) => now - t < 1600);
      this.blinks.push(now);
      if (this.blinks.length >= 3) {
        this.blinks = [];
        this.fire('tripleBlink'); // allowed even during the pause after a chord change
      }
    }
  }

  detectMouth(mar, now, locked) {
    if (!this.wantMouth) return;
    if (mar > 0.45) {
      this.mouthSince = this.mouthSince || now;
      if (this.mouthArmed && !locked && now - this.mouthSince > 300) {
        this.mouthArmed = false;
        this.fire('mouthOpen');
      }
    } else {
      this.mouthSince = 0;
      if (mar < 0.2) this.mouthArmed = true;
    }
  }

  // The current head pose becomes "level": everything is measured from here, whatever angle
  // the camera sees you from.
  // Level axes: across the eyes, and up = the phone's "up" (a head turns about the vertical,
  // not about the forehead line, which leans back) — so turning never reads as tilting.
  makeRef(frame) {
    const [X0, Y0] = frame;
    let up = [0, -1, 0]; // the image's up (the phone stands upright)
    up = sub3(up, scale3(X0, dot3(up, X0)));
    if (Math.hypot(up[0], up[1], up[2]) < 0.3) up = Y0; // phone lying flat or sideways to you: use the head's own up
    const U = norm3(up);
    if (dot3(U, Y0) < 0) up = scale3(U, -1);
    const Yl = norm3(up);
    const axes = [X0, Yl, cross3(X0, Yl)];
    // The level axes written in the head's own frame, so they turn with the head.
    const inHead = axes.map((v) => [dot3(v, frame[0]), dot3(v, frame[1]), dot3(v, frame[2])]);
    this.ref = { axes, inHead };
  }

  setReference() {
    if (this.levelLock && this.lockedRef) this.ref = this.lockedRef; // locked: always come back to the saved level
    else if (this.frame) this.makeRef(this.frame);
    this.s = { roll: 0, nod: 0, turn: 0 };
    this.neutral = { roll: 0, nod: 0, turn: 0 };
  }

  // Set level to the head's pose right now (the level button). With the level lock on, this
  // becomes the locked level that's kept until it's set again.
  calibrate() {
    if (this.frame) {
      this.makeRef(this.frame);
      this.s = { roll: 0, nod: 0, turn: 0 };
      this.neutral = { roll: 0, nod: 0, turn: 0 };
      if (this.levelLock) { this.lockedRef = this.ref; this.onLockedRef?.(this.ref); }
    } else if (this.s) this.neutral = { ...this.s };
    this.nodArmed = true;
    this.tilt = { side: 0, since: 0, fired: false };
    this.farSince = 0;
    this.turning = false;
    this.turnSince = 0;
  }

  relevel() {
    this.needsLevel = true;
    this.faceFrames = 0;
  }

  stop() {
    this.gen++; // any start or camera restart still under way gives up its camera
    this.running = false;
    this.paused = false;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    if (this.video) this.video.srcObject = null;
    this.onSignals(null);
    this.onFace?.(null);
  }
}

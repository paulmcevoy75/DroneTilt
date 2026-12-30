// Copies the MediaPipe WASM runtime into /public and downloads the face model,
// so the app works fully offline once installed on a phone.
import { cp, mkdir, stat, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';

const WASM_SRC = 'node_modules/@mediapipe/tasks-vision/wasm';
const WASM_DST = 'public/mediapipe/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const MODEL_DST = 'public/models/face_landmarker.task';

async function main() {
  if (existsSync(WASM_SRC)) {
    await mkdir(WASM_DST, { recursive: true });
    await cp(WASM_SRC, WASM_DST, { recursive: true });
    console.log('✓ MediaPipe WASM copied to', WASM_DST);
  } else {
    console.warn('! MediaPipe package not found; run npm install first.');
  }

  if (existsSync(MODEL_DST) && (await stat(MODEL_DST)).size > 1_000_000) {
    console.log('✓ Face model already present');
    return;
  }
  try {
    await mkdir('public/models', { recursive: true });
    const res = await fetch(MODEL_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    await writeFile(MODEL_DST, Buffer.from(await res.arrayBuffer()));
    console.log('✓ Face model downloaded to', MODEL_DST);
  } catch (err) {
    console.warn(`! Could not download the face model (${err.message}).`);
    console.warn('  The app will try to load it from Google at runtime instead (needs internet).');
    console.warn('  To bundle it, download this file manually into public/models/:');
    console.warn('  ' + MODEL_URL);
  }
}
main();

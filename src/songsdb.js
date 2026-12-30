// Song library stored on the phone in IndexedDB (room for thousands of songs).
const DB = 'drone-tilt-songs';
const STORE = 'songs';

let dbPromise;
function db() {
  dbPromise ||= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function run(mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const t = d.transaction(STORE, mode);
    const r = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(r?.result);
    t.onerror = () => reject(t.error);
  });
}

export const allSongs = () => run('readonly', (s) => s.getAll()).then((x) => x || []);
export const putSong = (song) => run('readwrite', (s) => s.put(song));
export const deleteSong = (id) => run('readwrite', (s) => s.delete(id));
export function putSongs(list) {
  return run('readwrite', (s) => { for (const song of list) s.put(song); });
}

/** Move songs saved by older versions (in localStorage) into the database once. */
export async function migrateOldSongs(key) {
  try {
    const old = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(old) && old.length) {
      await putSongs(old);
      localStorage.removeItem(key);
    }
  } catch {}
}

// Stores the player's own ambience recordings on the phone (IndexedDB).
const DB = 'drone-tilt-sounds';
const STORE = 'sounds';

function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function tx(mode, fn) {
  return open().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const out = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(out && out.result !== undefined ? out.result : out);
    t.onerror = () => reject(t.error);
  }));
}

export const saveUserSound = (id, name, data) => tx('readwrite', (s) => s.put({ id, name, data }));
export const removeUserSound = (id) => tx('readwrite', (s) => s.delete(id));
export async function listUserSounds() {
  try {
    const all = await tx('readonly', (s) => s.getAll());
    return all || [];
  } catch {
    return [];
  }
}

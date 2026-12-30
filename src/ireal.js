// Import songs exported from iReal Pro.
//
// iReal Pro shares songs as "irealb://…" links (inside an HTML file, an
// email, or copied text). Each link holds one song or a whole playlist.
// The chord chart inside is lightly scrambled; this reverses that, then
// reads the chord symbols in order.
import { parseChord } from './chords.js';

const MUSIC_PREFIX = '1r34LbKcu7';

function obfusc50(s) {
  const out = s.split('');
  for (let i = 0; i < 5; i++) {
    out[49 - i] = s[i];
    out[i] = s[49 - i];
  }
  for (let i = 10; i < 24; i++) {
    out[49 - i] = s[i];
    out[i] = s[49 - i];
  }
  return out.join('');
}

function unscramble(s) {
  let r = '';
  while (s.length > 50) {
    const p = s.slice(0, 50);
    s = s.slice(50);
    r += s.length < 2 ? p : obfusc50(p);
  }
  return r + s;
}

/** Pull the chord symbols out of an (unscrambled) iReal chart string. */
export function chordsFromChart(chart) {
  let s = chart
    .replace(/XyQ/g, ' ')
    .replace(/LZ/g, ' | ')
    .replace(/Kcl/g, ' | ')
    .replace(/<[^>]*>/g, ' ') // text comments
    .replace(/\([^)]*\)/g, ' ') // alternate chords (small, above the bar)
    .replace(/\*[A-Za-z]/g, ' ') // section marks *A *B *i …
    .replace(/T\d\d/g, ' ') // time signatures
    .replace(/N\d/g, ' ') // endings
    .replace(/[{}\[\]|,]/g, ' ');
  const out = [];
  // A chord: root, then quality characters, then optional /bass.
  const re = /([A-G][b#]?)((?:sus|alt|add|maj|[-+^ho0-9b#])*)(\/[A-G][b#]?)?/g;
  let m;
  while ((m = re.exec(s))) {
    const prev = s[m.index - 1];
    if (prev && /[a-zA-Z]/.test(prev) && !/[sl]/.test(prev)) continue; // part of another word
    const sym = m[1] + m[2] + (m[3] || '');
    const c = parseChord(sym) || parseChord(m[1] + m[2]) || parseChord(m[1]);
    if (!c) continue;
    const last = out[out.length - 1];
    if (last && last.root === c.root && last.quality === c.quality && last.bass === c.bass) continue;
    out.push(c);
  }
  return out;
}

function parseSongFields(raw, scrambled) {
  const fields = raw.split('=');
  let musicIdx = fields.findIndex((f) => f.startsWith(MUSIC_PREFIX));
  let chart;
  if (musicIdx >= 0) chart = unscramble(fields[musicIdx].slice(MUSIC_PREFIX.length));
  else {
    // Older unscrambled format: Title=Composer=Style=Key=n=Music
    musicIdx = fields.length > 5 ? 5 : fields.length - 1;
    chart = fields[musicIdx] || '';
  }
  let chords = chordsFromChart(chart);
  if (scrambled && chords.length < 2 && musicIdx >= 0) {
    // Fallback in case a chart wasn't scrambled after all.
    const plain = chordsFromChart(fields[musicIdx].replace(MUSIC_PREFIX, ''));
    if (plain.length > chords.length) chords = plain;
  }
  const composer = (fields[1] || '').trim();
  return {
    title: (fields[0] || 'Untitled').trim(),
    composer: composer.split(' ').length === 2 ? composer.split(' ').reverse().join(' ') : composer,
    style: (scrambled ? fields[3] : fields[2]) || '',
    key: (scrambled ? fields[4] : fields[3]) || '',
    chords
  };
}

/**
 * Find every iReal Pro link in some text or HTML (a shared song, a playlist,
 * or a whole iReal Pro backup) and return the songs, each only once, with the
 * names of the playlists it belongs to.
 * @returns {{songs: Array, playlists: string[]}}
 */
export function importIReal(text) {
  const links = text.match(/ireal(?:b|book):\/\/[^\s"'<>]+/g) || [];
  const byKey = new Map();
  const playlists = [];
  for (const link of links) {
    const scrambled = link.startsWith('irealb://');
    let body = link.replace(/^ireal(?:b|book):\/\//, '');
    try { body = decodeURIComponent(body); } catch { /* already decoded */ }
    const parts = body.split('===');
    let playlist = null;
    if (parts.length > 1 && !parts[parts.length - 1].includes('=')) playlist = parts.pop().trim();
    // A backup's big "BACKUP" list is the whole song library, not a playlist.
    if (playlist && /^backup$/i.test(playlist)) playlist = null;
    if (playlist) playlists.push(playlist);
    let pos = 0;
    for (const p of parts) {
      if (!p.trim()) continue;
      const song = parseSongFields(p, scrambled);
      if (song.chords.length < 2) continue;
      const key = song.title.toLowerCase() + '|' + song.chords.map((c) => c.root + c.quality + (c.bass ?? '')).join(',');
      const existing = byKey.get(key);
      const target = existing || song;
      if (!existing) { song.playlists = []; song.order = {}; byKey.set(key, song); }
      // Remember each playlist's own running order, as iReal Pro shows it.
      if (playlist && !target.playlists.includes(playlist)) { target.playlists.push(playlist); target.order[playlist] = pos; }
      pos++;
    }
  }
  return { songs: [...byKey.values()], playlists };
}

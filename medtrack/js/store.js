// ══════════════════════════════════════════
//  store.js — IndexedDB wrapper
// ══════════════════════════════════════════

const DB_NAME = 'medtrack';
const DB_VER  = 1;
let _db = null;

export function openDB() {
  return new Promise((resolve, reject) => {
    if (_db) return resolve(_db);
    const req = indexedDB.open(DB_NAME, DB_VER);
    req.onupgradeneeded = e => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('scripts'))
        db.createObjectStore('scripts', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('doseLogs'))
        db.createObjectStore('doseLogs', { keyPath: 'date' });
      if (!db.objectStoreNames.contains('settings'))
        db.createObjectStore('settings', { keyPath: 'key' });
    };
    req.onsuccess = e => { _db = e.target.result; resolve(_db); };
    req.onerror   = e => reject(e.target.error);
  });
}

function tx(store, mode = 'readonly') {
  return _db.transaction(store, mode).objectStore(store);
}

// ── Generic helpers ──
export function getAll(store) {
  return new Promise((res, rej) => {
    const r = tx(store).getAll();
    r.onsuccess = e => res(e.target.result);
    r.onerror   = e => rej(e.target.error);
  });
}
export function getOne(store, key) {
  return new Promise((res, rej) => {
    const r = tx(store).get(key);
    r.onsuccess = e => res(e.target.result);
    r.onerror   = e => rej(e.target.error);
  });
}
export function put(store, value) {
  return new Promise((res, rej) => {
    const r = tx(store, 'readwrite').put(value);
    r.onsuccess = e => res(e.target.result);
    r.onerror   = e => rej(e.target.error);
  });
}
export function remove(store, key) {
  return new Promise((res, rej) => {
    const r = tx(store, 'readwrite').delete(key);
    r.onsuccess = e => res(e.target.result);
    r.onerror   = e => rej(e.target.error);
  });
}

// ── Settings ──
export async function getSetting(key) {
  const row = await getOne('settings', key);
  return row ? row.value : null;
}
export async function setSetting(key, value) {
  await put('settings', { key, value });
}

// ── Scripts ──
export async function getScripts() {
  const rows = await getAll('scripts');
  return rows.sort((a,b) => (a.order||0) - (b.order||0));
}
export async function saveScript(script) {
  await put('scripts', script);
}
export async function deleteScript(id) {
  await remove('scripts', id);
}

// ── Dose logs ──
export function todayStr() {
  return new Date().toISOString().slice(0,10);
}
export async function getTodayLog() {
  const today = todayStr();
  let log = await getOne('doseLogs', today);
  if (!log) log = { date: today, buckets: {} };
  return log;
}
export async function saveDoseLog(log) {
  await put('doseLogs', log);
}
export async function getRecentLogs(n = 7) {
  const all = await getAll('doseLogs');
  return all.sort((a,b) => b.date.localeCompare(a.date)).slice(0, n);
}

/* PPS Pro — IndexedDB storage layer.
   All data lives in the browser's IndexedDB (far larger than localStorage).
   To go multi-device later, replace the functions below with calls to a server API. */
window.PPS = window.PPS || {};
(function (P) {
  const DB_NAME = 'pps_pro', VER = 1;
  const STORES = {
    users: { idx: [] },
    entries: { idx: ['uid'] },
    tests: { idx: ['uid'] },
    goals: { idx: ['uid'] },
    backups: { idx: ['uid'] },
  };
  let dbp = null;

  function open() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      if (!window.indexedDB) return rej(new Error('IndexedDB is not available in this browser (private mode?).'));
      const r = indexedDB.open(DB_NAME, VER);
      r.onupgradeneeded = () => {
        const db = r.result;
        for (const [name, c] of Object.entries(STORES)) {
          if (db.objectStoreNames.contains(name)) continue;
          const os = db.createObjectStore(name, { keyPath: 'id' });
          c.idx.forEach(i => os.createIndex(i, i));
        }
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    return dbp;
  }

  function run(store, mode, fn) {
    return open().then(db => new Promise((res, rej) => {
      const t = db.transaction(store, mode);
      const os = t.objectStore(store);
      let r;
      try { r = fn(os); } catch (e) { rej(e); return; }
      t.oncomplete = () => res(r && r.result);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error);
    }));
  }

  const get = (s, k) => run(s, 'readonly', os => os.get(k));
  const put = (s, v) => run(s, 'readwrite', os => os.put(v));
  const del = (s, k) => run(s, 'readwrite', os => os.delete(k));
  const all = s => run(s, 'readonly', os => os.getAll());
  const byUser = (s, uid) => run(s, 'readonly', os => os.index('uid').getAll(uid));

  function bulkPut(s, arr) {
    if (!arr.length) return Promise.resolve();
    return open().then(db => new Promise((res, rej) => {
      const t = db.transaction(s, 'readwrite');
      const os = t.objectStore(s);
      arr.forEach(v => os.put(v));
      t.oncomplete = () => res();
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error);
    }));
  }

  function bulkDelete(s, ids) {
    if (!ids.length) return Promise.resolve();
    return open().then(db => new Promise((res, rej) => {
      const t = db.transaction(s, 'readwrite');
      const os = t.objectStore(s);
      ids.forEach(id => os.delete(id));
      t.oncomplete = () => res();
      t.onerror = () => rej(t.error);
    }));
  }

  async function deleteUserData(uid, { keepBackups = false } = {}) {
    for (const s of ['entries', 'tests', 'goals', ...(keepBackups ? [] : ['backups'])]) {
      const rows = await byUser(s, uid);
      await bulkDelete(s, rows.map(r => r.id));
    }
  }

  P.db = { open, get, put, del, all, byUser, bulkPut, bulkDelete, deleteUserData };
  P.uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
})(window.PPS);

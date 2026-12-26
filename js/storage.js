/* ==========================================================
   Sensei Audio Tutor — 3-Layer Isolated Offline Storage
   Prefix: sensei_audio_tutor_
   App Slug: sensei-audio-tutor
   ========================================================== */

window.SenseiStorage = (() => {
  const APP_SLUG = 'sensei-audio-tutor';
  const LS_PREFIX = 'sensei_audio_tutor_';
  const DB_NAME = 'sensei_audio_tutor_db';
  const DB_VERSION = 1;
  const STORE_LESSONS = 'lessons';

  let dbPromise = null;

  // ---------- Layer 1: localStorage (small settings only) ----------
  function saveSetting(key, value) {
    try {
      localStorage.setItem(LS_PREFIX + key, typeof value === 'string' ? value : JSON.stringify(value));
    } catch (e) {
      console.warn('localStorage save failed:', e);
    }
  }

  function loadSetting(key, fallback = '') {
    try {
      const val = localStorage.getItem(LS_PREFIX + key);
      return val !== null ? val : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function getAllSettings() {
    const settings = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(LS_PREFIX)) {
          settings[k.slice(LS_PREFIX.length)] = localStorage.getItem(k);
        }
      }
    } catch (e) {}
    return settings;
  }

  // ---------- Layer 2: IndexedDB (lessons + audio blobs) ----------
  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_LESSONS)) {
          const store = db.createObjectStore(STORE_LESSONS, { keyPath: 'id' });
          store.createIndex('createdAt', 'createdAt', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  async function putLesson(lesson) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_LESSONS, 'readwrite');
      tx.objectStore(STORE_LESSONS).put(lesson);
      tx.oncomplete = () => resolve(lesson);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function getLesson(id) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_LESSONS, 'readonly');
      const req = tx.objectStore(STORE_LESSONS).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async function getAllLessons() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_LESSONS, 'readonly');
      const req = tx.objectStore(STORE_LESSONS).getAll();
      req.onsuccess = () => {
        const rows = req.result || [];
        rows.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        resolve(rows);
      };
      req.onerror = () => reject(req.error);
    });
  }

  async function deleteLesson(id) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_LESSONS, 'readwrite');
      tx.objectStore(STORE_LESSONS).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function clearLessons() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_LESSONS, 'readwrite');
      tx.objectStore(STORE_LESSONS).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  // ---------- Helpers for Blob <-> Base64 ----------
  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      if (!blob) return resolve(null);
      const reader = new FileReader();
      reader.onloadend = () => {
        const res = String(reader.result || '');
        const idx = res.indexOf(',');
        resolve(idx >= 0 ? res.slice(idx + 1) : res);
      };
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }

  function base64ToBlob(base64, mimeType) {
    if (!base64) return null;
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return new Blob([bytes], { type: mimeType || 'audio/mpeg' });
  }

  // ---------- Layer 3: JSON Backup Export / Import ----------
  async function exportBackup() {
    const lessons = await getAllLessons();
    const serialized = [];
    for (const item of lessons) {
      const copy = { ...item };
      if (copy.audioBlob instanceof Blob) {
        copy.audioMime = copy.audioBlob.type || 'audio/mpeg';
        copy.audioBase64 = await blobToBase64(copy.audioBlob);
      }
      delete copy.audioBlob;
      serialized.push(copy);
    }

    const payload = {
      app: APP_SLUG,
      version: 2,
      exportedAt: new Date().toISOString(),
      settings: getAllSettings(),
      data: {
        lessons: serialized
      }
    };

    const json = JSON.stringify(payload);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const dateStr = new Date().toISOString().slice(0, 10);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${APP_SLUG}-backup-${dateStr}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return serialized.length;
  }

  async function importBackup(file) {
    const text = await file.text();
    let backup;
    try {
      backup = JSON.parse(text);
    } catch {
      throw new Error('JSON ဖိုင်ပုံစံ မမှန်ပါ။');
    }
    if (!backup || backup.app !== APP_SLUG) {
      throw new Error(`ဒီ Backup ဖိုင်သည် "${APP_SLUG}" အတွက် မဟုတ်ပါ။`);
    }

    // Restore settings (skip overwriting API key only if empty in backup)
    if (backup.settings && typeof backup.settings === 'object') {
      for (const [k, v] of Object.entries(backup.settings)) {
        if (k === 'api_key' && !v) continue;
        saveSetting(k, v);
      }
    }

    // Restore lessons
    const lessons = backup?.data?.lessons || [];
    let count = 0;
    for (const raw of lessons) {
      const lesson = { ...raw };
      if (lesson.audioBase64) {
        lesson.audioBlob = base64ToBlob(lesson.audioBase64, lesson.audioMime || 'audio/mpeg');
      }
      delete lesson.audioBase64;
      await putLesson(lesson);
      count++;
    }
    return count;
  }

  return {
    APP_SLUG,
    LS_PREFIX,
    DB_NAME,
    saveSetting,
    loadSetting,
    openDB,
    putLesson,
    getLesson,
    getAllLessons,
    deleteLesson,
    clearLessons,
    exportBackup,
    importBackup
  };
})();

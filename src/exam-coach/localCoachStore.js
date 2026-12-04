const DB_NAME = 'waraq-exam-coach';
const DB_VERSION = 1;
const STORE_NAME = 'snapshots';

let dbPromise;

function openCoachDb() {
  if (dbPromise) return dbPromise;
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('This browser does not support local Exam Coach storage.'));
  }

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open local Exam Coach storage.'));
    request.onblocked = () => reject(new Error('Close other WARAQ tabs to finish opening local Exam Coach storage.'));
  }).catch((error) => {
    dbPromise = null;
    throw error;
  });

  return dbPromise;
}

export async function loadLocalCoachSnapshot(uid) {
  if (!uid) return null;
  const db = await openCoachDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readonly');
    const request = transaction.objectStore(STORE_NAME).get(uid);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error || new Error('Could not read the saved Exam Coach session.'));
    transaction.onabort = () => reject(transaction.error || new Error('Could not read the saved Exam Coach session.'));
  });
}

export async function saveLocalCoachSnapshot(uid, patch) {
  if (!uid) throw new Error('Sign in to save this Exam Coach session in Chrome.');
  const db = await openCoachDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.get(uid);
    let saved;

    request.onsuccess = () => {
      saved = {
        ...(request.result || {}),
        ...patch,
        uid,
        updatedAt: new Date().toISOString(),
      };
      store.put(saved, uid);
    };
    request.onerror = () => transaction.abort();
    transaction.oncomplete = () => resolve(saved);
    transaction.onerror = () => reject(transaction.error || new Error('Could not save the Exam Coach session in Chrome.'));
    transaction.onabort = () => reject(transaction.error || new Error('Could not save the Exam Coach session in Chrome.'));
  });
}

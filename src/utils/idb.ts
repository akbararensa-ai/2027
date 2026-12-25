const DB_NAME = 'myLiFEOS-media-v2';
const STORE_NAME = 'media';
const DB_VERSION = 1;

let activeNamespace = '';

export function setMediaNamespace(accountId: string): void {
  activeNamespace = accountId ? `${accountId}::` : '';
}

function scopedKey(key: string): string {
  if (!activeNamespace || key.includes('::')) return key;
  return `${activeNamespace}${key}`;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Gagal membuka database media'));
  });
}

export async function saveMedia(key: string, dataUrl: string): Promise<boolean> {
  try {
    const db = await openDB();
    const target = scopedKey(key);
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(dataUrl, target);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error || new Error('Gagal menyimpan media'));
    });
  } catch {
    return false;
  }
}

export async function getMedia(key: string): Promise<string | null> {
  try {
    const db = await openDB();
    const target = scopedKey(key);
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(target);
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function deleteMedia(key: string): Promise<void> {
  try {
    const db = await openDB();
    const target = scopedKey(key);
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(target);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore cleanup failures
  }
}

export async function clearNamespaceMedia(accountId?: string): Promise<void> {
  const prefix = accountId !== undefined ? (accountId ? `${accountId}::` : '') : activeNamespace;
  try {
    const db = await openDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          const k = String(cursor.key);
          if (!prefix || k.startsWith(prefix)) {
            cursor.delete();
          }
          cursor.continue();
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
}

export async function clearAllMedia(): Promise<void> {
  await clearNamespaceMedia();
}

export async function getAllMediaEntries(accountId?: string): Promise<Record<string, string>> {
  const prefix = accountId !== undefined ? (accountId ? `${accountId}::` : '') : activeNamespace;
  try {
    const db = await openDB();
    return await new Promise((resolve) => {
      const result: Record<string, string> = {};
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          const k = String(cursor.key);
          if (typeof cursor.value === 'string' && (!prefix || k.startsWith(prefix))) {
            const stripped = prefix && k.startsWith(prefix) ? k.slice(prefix.length) : k;
            result[stripped] = cursor.value;
          }
          cursor.continue();
        } else {
          resolve(result);
        }
      };
      req.onerror = () => resolve(result);
    });
  } catch {
    return {};
  }
}

export async function migrateLegacyMediaToNamespace(accountId: string): Promise<number> {
  try {
    const db = await openDB();
    const toCopy: { key: string; val: string }[] = [];
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          const k = String(cursor.key);
          if (!k.includes('::') && typeof cursor.value === 'string') {
            toCopy.push({ key: k, val: cursor.value });
          }
          cursor.continue();
        } else {
          resolve();
        }
      };
      req.onerror = () => resolve();
    });
    if (toCopy.length === 0) return 0;
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      for (const item of toCopy) {
        store.put(item.val, `${accountId}::${item.key}`);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    return toCopy.length;
  } catch {
    return 0;
  }
}

export async function getRawMedia(fullKey: string): Promise<string | null> {
  try {
    const db = await openDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(fullKey);
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export function compressImageFile(
  file: File,
  maxDimension = 1400,
  quality = 0.78
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('File harus berupa gambar'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas tidak tersedia'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Gambar gagal dimuat'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Gagal membaca file'));
    reader.readAsDataURL(file);
  });
}

export async function estimateMediaUsageKB(): Promise<number> {
  const entries = await getAllMediaEntries();
  let bytes = 0;
  for (const val of Object.values(entries)) {
    bytes += val.length * 0.75;
  }
  return Math.round(bytes / 1024);
}

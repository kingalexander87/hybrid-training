import { localOnlySync } from './sync';
import { unsetNutritionSource } from './nutritionSource';
import { CORRUPT_KEY, STORAGE_KEY, parseSnapshot, seedSnapshot } from './snapshot';
import type { AppSnapshot } from './snapshotTypes';

export const REAL_BACKUP_KEY = 'hybrid-training-real';

const DB_NAME = 'hybrid-training';
const STORE = 'kv';
const IDB_KEY = 'snapshot';

export interface LoadResult {
  snapshot: AppSnapshot;
  corrupt: boolean;
  persistError: string | null;
}

export function loadSnapshotSync(): LoadResult {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { snapshot: stampIntegrations(seedSnapshot()), corrupt: false, persistError: null };
    const parsed = parseSnapshot(JSON.parse(raw));
    if (!parsed) {
      try {
        localStorage.setItem(CORRUPT_KEY, raw);
      } catch {
        /* ignore quota while preserving the in-memory seed */
      }
      return { snapshot: stampIntegrations(seedSnapshot()), corrupt: true, persistError: null };
    }
    return { snapshot: stampIntegrations(parsed), corrupt: false, persistError: null };
  } catch {
    return {
      snapshot: stampIntegrations(seedSnapshot()),
      corrupt: false,
      persistError: 'This browser isn’t keeping storage. The app will forget changes when you close it.',
    };
  }
}

export function parkRealSnapshot(snapshot: AppSnapshot): void {
  if (snapshot.demo) return;
  localStorage.setItem(REAL_BACKUP_KEY, JSON.stringify(snapshot));
}

export function takeParkedSnapshot(): AppSnapshot | null {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(REAL_BACKUP_KEY);
    localStorage.removeItem(REAL_BACKUP_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  try {
    return parseSnapshot(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveSnapshotSync(snapshot: AppSnapshot): string | null {
  const stamped = stampIntegrations(snapshot);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stamped));
  } catch {
    return 'Couldn’t save on this phone. Export a backup from Settings before you close the app.';
  }
  void saveIdb(stamped);
  return null;
}

export async function loadSnapshotIdb(): Promise<AppSnapshot | null> {
  try {
    const value = await idbGet();
    if (!value) return null;
    return parseSnapshot(value);
  } catch {
    return null;
  }
}

function stampIntegrations(snapshot: AppSnapshot): AppSnapshot {
  return {
    ...snapshot,
    integrations: { sync: localOnlySync.id === 'local' ? 'local' : 'local', nutritionFeed: unsetNutritionSource.id === 'manual' ? 'manual' : 'manual' },
  };
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function idbGet(): Promise<unknown> {
  if (typeof indexedDB === 'undefined') return null;
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const request = tx.objectStore(STORE).get(IDB_KEY);
      request.onsuccess = () => resolve(request.result ?? null);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

async function saveIdb(snapshot: AppSnapshot): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(snapshot, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export function pickNewer(current: AppSnapshot, incoming: AppSnapshot | null): AppSnapshot {
  if (!incoming) return current;
  if (!current.updatedAt) return incoming.updatedAt ? incoming : current;
  if (!incoming.updatedAt) return current;
  return incoming.updatedAt > current.updatedAt ? incoming : current;
}

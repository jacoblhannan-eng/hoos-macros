/** Small IndexedDB wrapper living in the extension origin (spec §1: dictionary, dismissals). */
const DB_NAME = 'proofmark';
const VERSION = 1;

export type StoreName = 'dictionary' | 'dismissals' | 'dismissCounts';

let dbPromise: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const name of ['dictionary', 'dismissals', 'dismissCounts'] as const) if (!db.objectStoreNames.contains(name)) db.createObjectStore(name);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB open failed'));
  });
  return dbPromise;
}

function wrap<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'));
  });
}

export async function keys(store: StoreName): Promise<string[]> {
  const db = await open();
  const all = await wrap(db.transaction(store).objectStore(store).getAllKeys());
  return all.filter((k): k is string => typeof k === 'string');
}

export async function get<T>(store: StoreName, key: string): Promise<T | undefined> {
  const db = await open();
  return (await wrap(db.transaction(store).objectStore(store).get(key))) as T | undefined;
}

export async function put(store: StoreName, key: string, value: unknown): Promise<void> {
  const db = await open();
  await wrap(db.transaction(store, 'readwrite').objectStore(store).put(value, key));
}

export async function del(store: StoreName, key: string): Promise<void> {
  const db = await open();
  await wrap(db.transaction(store, 'readwrite').objectStore(store).delete(key));
}

export async function clear(store: StoreName): Promise<void> {
  const db = await open();
  await wrap(db.transaction(store, 'readwrite').objectStore(store).clear());
}

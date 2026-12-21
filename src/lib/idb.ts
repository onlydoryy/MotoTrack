// A tiny promise wrapper around IndexedDB, used as a key–value store by demo mode.
// IndexedDB holds far more than localStorage and stores Blobs (photos, PDFs) directly.

const databaseName = "mototrack-demo";
const storeName = "kv";

let opening: Promise<IDBDatabase> | null = null;

function open() {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Browser storage is unavailable."));
  });
  return opening;
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const request = action(db.transaction(storeName, mode).objectStore(storeName));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Browser storage failed."));
  });
}

export const idb = {
  get: <T>(key: string) => run<T | undefined>("readonly", (store) => store.get(key)),
  set: (key: string, value: unknown) => run("readwrite", (store) => store.put(value, key)).then(() => undefined),
  delete: (key: string) => run("readwrite", (store) => store.delete(key)).then(() => undefined),
  keys: () => run<IDBValidKey[]>("readonly", (store) => store.getAllKeys()).then((keys) => keys.map(String)),
};

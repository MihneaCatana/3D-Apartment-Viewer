import type { Plan, ItemType } from "../plan/model.ts";
const db = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("forma-planner", 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore("projects", { keyPath: "id" });
      req.result.createObjectStore("settings");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
async function transaction<T>(
  store: string,
  mode: IDBTransactionMode,
  run: (s: IDBObjectStore) => IDBRequest<T>,
) {
  const d = await db();
  return new Promise<T>((resolve, reject) => {
    const tx = d.transaction(store, mode);
    let req: IDBRequest<T>;
    try {
      req = run(tx.objectStore(store));
    } catch (error) {
      tx.abort();
      d.close();
      reject(error);
      return;
    }
    tx.oncomplete = () => {
      d.close();
      resolve(req.result);
    };
    tx.onabort = tx.onerror = () => {
      d.close();
      reject(tx.error || req.error);
    };
  });
}
export const save = (p: Plan) =>
  transaction("projects", "readwrite", (s) => s.put(p));
export const list = () =>
  transaction<Plan[]>("projects", "readonly", (s) => s.getAll());
export const remove = (id: string) =>
  transaction<undefined>("projects", "readwrite", (s) => s.delete(id));
export const saveCatalogue = (c: ItemType[]) =>
  transaction("settings", "readwrite", (s) => s.put(c, "catalogue"));
export const loadCatalogue = () =>
  transaction<ItemType[] | undefined>("settings", "readonly", (s) =>
    s.get("catalogue"),
  );

const photoKey = (id: string) => "product-photo:" + id;
export const loadProductPhoto = (id: string) =>
  transaction<Blob | undefined>("settings", "readonly", s => s.get(photoKey(id)));
export const saveProductPhoto = (id: string, photo?: Blob) =>
  photo
    ? transaction("settings", "readwrite", s => s.put(photo, photoKey(id)))
    : transaction("settings", "readwrite", s => s.delete(photoKey(id)));

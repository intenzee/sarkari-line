// A small database inside the browser. Nothing in it leaves the device.
let opening;
const open = () => (opening ||= new Promise((yes, no) => {
  const r = indexedDB.open("sarkari-line", 1);
  r.onupgradeneeded = () => { r.result.createObjectStore("kv"); r.result.createObjectStore("files", { keyPath: "id" }); };
  r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); opening = null; }; yes(r.result); };
  r.onerror = () => { opening = null; no(r.error); };
}));
/** Runs one request. Writing counts as done only when the browser has stored it. */
const run = async (store, mode, ask) => {
  const db = await open();
  return new Promise((yes, no) => { const t = db.transaction(store, mode), r = ask(t.objectStore(store)); t.oncomplete = () => yes(r.result); t.onerror = t.onabort = () => no(t.error || r.error); });
};
export const kv = {
  get: (k) => run("kv", "readonly", (s) => s.get(k)),
  set: (k, v) => run("kv", "readwrite", (s) => s.put(v, k)),
  clear: () => run("kv", "readwrite", (s) => s.clear()),
};
export const files = {
  all: () => run("files", "readonly", (s) => s.getAll()),
  put: (f) => run("files", "readwrite", (s) => s.put(f)),
  remove: (id) => run("files", "readwrite", (s) => s.delete(id)),
  clear: () => run("files", "readwrite", (s) => s.clear()),
};

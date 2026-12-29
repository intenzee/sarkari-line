// Words in the reader's language. English text is the key, so English needs no table and nothing can go blank.
//   tr("Search")                      a fixed text
//   tr`${n} days left`                looked up as "{0} days left"
let table = null;
export const missing = new Set();
export const setTable = (x) => { table = x; };
export const lang = () => (table ? "hi" : "en");
/** The key of a tagged text: each value becomes {0}, {1}, … */
export const keyOf = (parts) => parts.reduce((a, s, i) => `${a}{${i - 1}}${s}`);
export function tr(s, ...values) {
  const key = Array.isArray(s) ? keyOf(s) : s;
  if (!key) return key;
  let text = key;
  if (table) { if (Object.hasOwn(table, key)) text = table[key]; else missing.add(key); }
  return Array.isArray(s) ? text.replace(/\{(\d+)\}/g, (_, i) => values[i]) : text;
}
export const trAll = (list) => list.map((s) => tr(s));

// Hindi pages load their table before anything else runs. If that fails, the page still works in English.
if (typeof document !== "undefined" && document.documentElement.lang === "hi") {
  try { const r = await fetch(new URL("../data/hi.json", import.meta.url)); if (r.ok) setTable(await r.json()); } catch { /* English */ }
}

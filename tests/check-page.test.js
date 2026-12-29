// Opens the real "Can I apply?" page script with a small stand-in for the browser, and draws results for many people.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

class El {
  constructor(tag) { this.tag = tag; this.kids = []; this.attrs = {}; this.dataset = {}; this.hidden = false; this.value = ""; this.checked = false; this.classList = { toggle() {}, add() {}, contains: () => false }; }
  append(...k) { this.kids.push(...k); } replaceChildren(...k) { this.kids = k; }
  setAttribute(k, v) { this.attrs[k] = v; } toggleAttribute() {} addEventListener() {} focus() {} reset() {}
  querySelector() { return new El("x"); } querySelectorAll() { return []; } closest() { return { hidden: !this.value, dataset: {} }; } getBoundingClientRect() { return { top: 0 }; }
  get textContent() { return this.kids.map((k) => (k instanceof El ? k.textContent : String(k))).join(" "); } set textContent(v) { this.kids = [v]; }
}
const jobs = await readFile(new URL("../data/jobs.json", import.meta.url), "utf8");
const out = new El("section"), form = new El("form"), store = new Map(), names = {};
form.elements = new Proxy(names, { get: (t, k) => (t[k] ||= new El(k)) });
const page = new Proxy(form, { get: (t, k) => (k in t ? t[k] : typeof k === "string" ? form.elements[k] : undefined) });
Object.assign(globalThis, {
  document: { documentElement: { lang: "en" }, body: Object.assign(new El("body"), { dataset: { root: "", shared: "", jobs: "x" } }), createElement: (t) => new El(t), querySelector: (s) => (s === "#results" ? out : s === "#form" ? page : s === "#checked" || s === "a.lang" ? null : new El(s)), querySelectorAll: () => [], addEventListener() {} },
  localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) },
  fetch: async () => ({ ok: true, json: async () => JSON.parse(jobs) }), location: { origin: "", pathname: "", search: "" }, scrollTo() {}, scrollY: 0,
});
globalThis.window = globalThis;

test("results are drawn for every kind of person, with no gaps in the text", async () => {
  const people = [["2006-05-01", "10", {}], ["2004-05-01", "iti", { iti: "fitter", stream: "none" }], ["2000-07-15", "degree", { degree: "ba", stream: "pcm" }], ["1995-02-01", "pg", { degree: "ba", pg: "ma", stream: "arts" }], ["1990-02-01", "diploma", { diploma: "civil", stream: "pcm" }]];
  for (const [i, [dob, level, more]] of people.entries()) for (const state of ["UP", "TN", "LD"]) {
    store.clear(); store.set("job-matcher-answers", JSON.stringify({ dob, level, gender: "F", category: "OBC", state, stream: "", iti: "", diploma: "", degree: "", pg: "", ...more }));
    out.kids = []; for (const k of Object.keys(names)) delete names[k];
    form.elements.gender.value = "F"; form.elements.category.value = "OBC"; // the real page ticks these as radio buttons
    await import(`../src/check.js?${i}${state}`);
    for (let n = 0; n < 50 && !/out of/.test(out.textContent); n++) await new Promise((r) => setTimeout(r, 10));
    assert.match(out.textContent, /open recruitments? we have checked/, `${level} ${state}`);
    assert.doesNotMatch(out.textContent, /\bundefined\b|\bNaN\b|\[object/, `${level} ${state}`);
  }
});

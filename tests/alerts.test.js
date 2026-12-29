// Alerts for new jobs, and files kept on the device.
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";
import { closing, fitting, learn, messages, recent, refreshSaved } from "../src/alerts-core.js";
import { buildProfile } from "../src/engine.js";
import { background } from "../scripts/bundle.mjs";
import { fileType, sizeText } from "../src/tools-core.js";

const fit = (id, o = {}) => ({ id, title: `Job ${id}`, org: "Org", closes: "2027-01-20", sure: true, ...o });
const DAY = "2027-01-05";

test("the first look sets the starting point: nothing is news yet", () => {
  const m = learn(undefined, [fit("a"), fit("b")], DAY);
  assert.deepEqual(m, { known: { a: "", b: "" }, unread: [] }); assert.deepEqual(recent(m, [fit("a")], DAY), []);
});
test("a job added later is news once, stays listed for two weeks, and leaves when it closes", () => {
  const all = [fit("a"), fit("b")];
  let m = learn(learn(undefined, [fit("a")], DAY), all, "2027-01-06");
  assert.deepEqual(m.unread, ["b"]); assert.deepEqual(recent(m, all, "2027-01-06").map((f) => f.id), ["b"]);
  m = learn({ ...m, unread: [] }, all, "2027-01-07"); assert.deepEqual(m.unread, []);
  assert.equal(recent(m, all, "2027-01-20").length, 1); assert.equal(recent(m, all, "2027-01-21").length, 0);
  assert.deepEqual(learn({ ...m, unread: ["b"] }, [fit("a")], "2027-01-08"), { known: { a: "" }, unread: [] });
});
test("saved jobs follow an extended last date", () => {
  const s = { a: { id: "a", c: "2027-01-05", step: 1 }, x: { id: "x", c: "2027-01-06", step: 0 } };
  assert.deepEqual(refreshSaved(s, [{ id: "a", closes: "2027-01-15" }]), { a: { id: "a", c: "2027-01-15", step: 1 }, x: s.x });
  assert.equal(refreshSaved(s, [{ id: "a", closes: "2027-01-05" }]), null);
});
test("reminders come 3 days before and again on the last two days, only while not applied", () => {
  const at = (c, step = 0) => closing({ a: { id: "a", t: "A", c, step } }, DAY).map((s) => s.key);
  assert.deepEqual(at("2027-01-09"), []); assert.deepEqual(at("2027-01-08"), ["a 2027-01-08 3"]); assert.deepEqual(at("2027-01-06"), ["a 2027-01-06 1"]);
  assert.deepEqual(at("2027-01-05"), ["a 2027-01-05 1"]); assert.deepEqual(at("2027-01-04"), []); assert.deepEqual(at("2027-01-06", 1), []);
});
test("nothing is said twice, and unsure jobs are not called a fit", () => {
  const ask = { known: { a: "" }, saved: { s: { id: "s", t: "Saved job", c: "2027-01-06", step: 0 } }, told: {}, fits: [fit("a"), fit("b"), fit("c", { sure: false })], today: DAY };
  const one = messages(ask);
  assert.deepEqual(one.out.map((m) => m.title), ["2 new jobs may fit you", "A job you saved closes soon"]);
  assert.deepEqual(messages({ ...ask, told: one.told }).out, []);
  assert.equal(messages({ ...ask, saved: {}, fits: [fit("b")] }).out[0].title, "1 new job fits you");
  assert.equal(messages({ ...ask, saved: {}, fits: [fit("c", { sure: false })] }).out[0].title, "1 new job may fit you");
});

/** Runs the real background script with a stand-in for the browser. */
async function run(alerts, jobsFile) {
  const read = async (p) => JSON.parse(await readFile(new URL(`../data/${p}`, import.meta.url), "utf8")), data = { "data/jobs.json": jobsFile, "hi/data/jobs.json": jobsFile, "data/hi.json": await read("hi.json") };
  const kept = { alerts }, shown = [], on = {}, asked = [];
  const request = (t, result) => { const r = { result }; queueMicrotask(() => { r.onsuccess?.(); t?.oncomplete?.(); }); return r; };
  const db = { transaction: () => { const t = { objectStore: () => ({ get: (k) => request(t, kept[k]), put: (v, k) => { kept[k] = v; return request(t); } }) }; return t; } };
  const self = { addEventListener: (n, f) => { on[n] = f; }, registration: { scope: "https://example.org/app/", showNotification: async (title, o) => { shown.push({ title, ...o }); } } };
  vm.runInNewContext(await background(), { self, URL, Intl, Date, Promise, Map, Set, queueMicrotask, indexedDB: { open: () => request(null, db) }, fetch: async (u) => { const p = u.href.replace("https://example.org/app/", ""); asked.push(p); return { ok: p in data, json: async () => structuredClone(data[p]) }; } });
  const go = async () => { let done; on.periodicsync({ tag: "new-jobs", waitUntil: (p) => { done = p; } }); await done; };
  return { go, shown, kept, asked };
}
const form = { dob: "2000-07-15", gender: "M", category: "UR", state: "UP", level: "degree", stream: "pcm", degree: "ba" };
test("the background script finds a new job, says it once, and opens the right page", async () => {
  const file = JSON.parse(await readFile(new URL("../data/jobs.json", import.meta.url), "utf8"));
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  file.jobs.forEach((j) => { j.closes = "2099-01-01"; }); // so this test does not expire with the jobs
  const fits = fitting(buildProfile(form), file.jobs, today), [fresh, ...rest] = fits, known = Object.fromEntries(rest.map((f) => [f.id, ""]));
  assert.ok(rest.length > 3);
  for (const lang of ["en", "hi"]) {
    const w = await run({ form, saved: {}, known, lang }, file);
    await w.go(); await w.go();
    assert.equal(w.shown.length, 1, lang); assert.ok(w.shown[0].body.includes(fresh.title));
    assert.equal(w.shown[0].data, `https://example.org/app/${lang === "hi" ? "hi/" : ""}saved.html`);
    assert.match(w.shown[0].title, lang === "hi" ? /^1 नई नौकरी/ : /^1 new job/); assert.ok(w.asked.every((p) => /^(hi\/)?data\/(jobs|hi)\.json$/.test(p)));
  }
});
test("with alerts off the background script reads and says nothing", async () => {
  const w = await run(undefined, { jobs: [] }); await w.go(); assert.deepEqual([w.shown, w.asked], [[], []]);
});
test("only harmless kinds of file can be kept", () => {
  assert.equal(fileType("My CV.PDF"), "application/pdf"); assert.equal(fileType("photo.jpeg"), "image/jpeg");
  for (const n of ["a.html", "a.svg", "a.js", "a.pdf.exe", "pdf", ""]) assert.equal(fileType(n), "", n);
  assert.equal(sizeText(100), "1 KB"); assert.equal(sizeText(51200), "50 KB"); assert.equal(sizeText(2621440), "2.5 MB");
});

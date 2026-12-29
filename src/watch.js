// Notices new jobs for the saved answers, and keeps the background checker up to date.
import { $$, SHARED, answers, load, saved, today, watching } from "./common.js";
import { buildProfile } from "./engine.js";
import { fitting, learn, refreshSaved } from "./alerts-core.js";
import { kv } from "./db.js";
import { lang, tr } from "./i18n.js";

export const hasAnswers = () => { const f = answers.get(); return !!(f?.dob && f.level); };
const can = "serviceWorker" in navigator && "Notification" in window && "PeriodicSyncManager" in window;

/** Compares the saved answers with the job list, once for each new list and day. `need` also returns the jobs. */
export async function look({ need = false } = {}) {
  if (!hasAnswers()) return null;
  const now = today(), stamp = `${document.body.dataset.jobs} ${now}`;
  if (!need && watching.get().stamp === stamp) { badge(); return null; }
  const { jobs } = await load("jobs.json");
  // Read the memory only now: another part of the page may have updated it while the list was loading.
  const fits = fitting(buildProfile(answers.get()), jobs, now), memory = learn(watching.get().memory, fits, now), dates = refreshSaved(saved.get(), jobs);
  watching.set({ ...watching.get(), stamp, memory });
  if (dates) saved.set(dates);
  badge(); await mirror();
  return { fits, memory };
}
/** New answers make every match look new, so start again from today's jobs. */
export async function restart() { const w = watching.get(); watching.set({ on: w.on }); await look(); }
export function read() { const w = watching.get(); if (w.memory?.unread.length) { watching.set({ ...w, memory: { ...w.memory, unread: [] } }); badge(); } }
function badge() {
  const n = watching.get().memory?.unread.length || 0;
  for (const a of $$('nav a[href$="saved.html"]')) { a.querySelector(".new")?.remove(); if (n) { const s = document.createElement("span"); s.className = "new"; s.textContent = tr`${n} new`; a.append(" ", s); } }
}

// ---------- alerts while the site is closed ----------
/** Copies what the background checker needs. It cannot read localStorage. */
export async function mirror() {
  const w = watching.get();
  if (!w.on || !hasAnswers()) return;
  await kv.set("alerts", { form: answers.get(), saved: saved.get(), known: w.memory?.known || {}, lang: lang() });
}
/** cannot | home (add the site to the home screen first) | blocked | off | on */
export async function state() {
  if (!can) return "cannot";
  try { if ((await navigator.permissions.query({ name: "periodic-background-sync" })).state !== "granted") return "home"; } catch { return "cannot"; }
  if (Notification.permission === "denied") return "blocked";
  const reg = await navigator.serviceWorker.getRegistration(SHARED || "./");
  return watching.get().on && Notification.permission === "granted" && (await reg?.periodicSync.getTags())?.includes("new-jobs") ? "on" : "off";
}
export async function turnOn() {
  if ((await Notification.requestPermission()) !== "granted") return state();
  await navigator.serviceWorker.register(`${SHARED}sw.js`);
  const reg = await navigator.serviceWorker.ready;
  await reg.periodicSync.register("new-jobs", { minInterval: 12 * 3600 * 1000 });
  watching.set({ ...watching.get(), on: true });
  await mirror();
  await reg.showNotification(tr("Alerts are on"), { body: tr("You will hear when a new job fits you."), tag: "new", lang: lang(), icon: `${SHARED}icon-192.png`, data: new URL("saved.html", location.href).href });
  return "on";
}
export async function turnOff() {
  const { on, ...w } = watching.get(); watching.set(w);
  if ("serviceWorker" in navigator) await (await navigator.serviceWorker.getRegistration(SHARED || "./"))?.unregister();
  try { await kv.clear(); } catch { /* nothing was stored */ }
}
/** Called when the answers are cleared: alerts have nothing to compare any more. */
export async function forget() { watching.clear(); badge(); await turnOff(); }

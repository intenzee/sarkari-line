// Runs on every page: hides closed jobs, counts days, saves jobs on this device.
import { daysBetween, niceDate } from "./engine.js";
import { STALE_AFTER_DAYS } from "./site.js";
import { tr } from "./i18n.js";

export const $ = (s, root = document) => root.querySelector(s);
export const $$ = (s, root = document) => [...root.querySelectorAll(s)];
/** Closing dates are Indian dates, so "today" is the date in India. */
export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
export const ROOT = document.body.dataset.root || "";
/** Jobs are written once per language. Notices are the same for everyone. */
export const SHARED = document.body.dataset.shared || ROOT;
export const load = async (p) => { const r = await fetch(`${/^(jobs|list)\./.test(p) ? ROOT : SHARED}data/${p}`); if (!r.ok) throw new Error(r.status); return r.json(); };

function box(key, empty) {
  let memory = null; // private mode: lasts until the page closes
  return {
    get() { try { return JSON.parse(localStorage.getItem(key)) ?? memory ?? empty(); } catch { return memory ?? empty(); } },
    set(v) { memory = v; try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* private mode */ } },
    clear() { memory = null; try { localStorage.removeItem(key); } catch { /* private mode */ } },
  };
}
export const answers = box("job-matcher-answers", () => null);
export const saved = box("saved-jobs", () => ({}));
export const ticks = box("document-ticks", () => ({}));
/** What is already known about matching jobs: { stamp, memory: { known, unread }, on } */
export const watching = box("job-alerts", () => ({}));

export const leftText = (closes, now) => { const n = daysBetween(now, closes); return n < 0 ? tr("Closed") : n === 0 ? tr("Last day today") : n === 1 ? tr("1 day left") : tr`${n} days left`; };

/** Fills in "days left" and hides jobs whose last date has passed. Pages are built once, so this keeps them right every day. */
export function freshen(root = document) {
  const now = today();
  for (const el of $$("li[data-closes]", root)) if (el.dataset.closes < now) el.remove();
  for (const el of $$("[data-left]", root)) {
    const { left, from } = el.dataset;
    el.textContent = from && from > now ? tr`Form opens ${niceDate(from)}` : leftText(left, now);
    el.classList.toggle("soon", !(from > now) && daysBetween(now, left) <= 3);
  }
  for (const el of $$("[data-ends]", root)) if (el.dataset.ends < now) el.remove();
  for (const el of $$(".apply[data-to]", root)) if (el.dataset.to >= now && el.dataset.from <= now) el.classList.add("open");
  for (const el of $$(".stop.month", root)) if (!$(".examitem", el)) el.remove();
}
export function markSaved(root = document) {
  const s = saved.get();
  for (const b of $$(".save", root)) { const on = !!s[JSON.parse(b.dataset.save).id]; b.setAttribute("aria-pressed", String(on)); b.textContent = tr(on ? "Saved" : "Save"); }
}
export async function share(text, url, status) {
  if (navigator.share) { try { await navigator.share({ text, url }); return; } catch (e) { if (e.name === "AbortError") return; } }
  try { await navigator.clipboard.writeText(`${text} ${url}`); if (status) status.textContent = tr("Copied. Paste it anywhere."); }
  catch { if (status) status.textContent = `${text} ${url}`; }
}
export function download(name, blob) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
export const stamp = () => new Date().toISOString().replace(/[-:]|\.\d+/g, "");

document.addEventListener("click", async (e) => {
  const b = e.target.closest?.(".save, .ics");
  if (!b) return;
  if (b.classList.contains("save")) {
    const s = saved.get(), j = JSON.parse(b.dataset.save);
    if (s[j.id]) delete s[j.id]; else s[j.id] = { ...j, step: 0 };
    saved.set(s); markSaved(); if (watching.get().on) (await import("./watch.js")).mirror();
  } else {
    const { calendarFile } = await import("./tools-core.js");
    download("exam-date.ics", new Blob([calendarFile([JSON.parse(b.dataset.ics)], stamp())], { type: "text/calendar" }));
  }
});
document.addEventListener("click", (e) => { for (const d of $$("details.menu[open]")) if (!d.contains(e.target)) d.open = false; });

// The language link keeps the search and filters of this page.
$("a.lang")?.addEventListener("click", (e) => { e.currentTarget.search = location.search; });

freshen(); markSaved();
const c = $("#checked");
if (c) { const age = daysBetween(c.dataset.notices, today()); if (age > STALE_AFTER_DAYS) c.append(` ${tr`That was ${age} days ago, so new notices may be missing.`}`); }
// People who saved their answers see on every page when a new job fits them.
if (answers.get()?.level) import("./watch.js").then((w) => w.look()).catch(() => { /* offline: the page still works */ });

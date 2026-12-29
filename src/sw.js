// Runs in the background, only for people who turned alerts on. The build joins it with the modules it needs.
import { buildProfile } from "./engine.js";
import { fitting, messages, refreshSaved } from "./alerts-core.js";
import { kv } from "./db.js";
import { setTable } from "./i18n.js";

const json = async (p) => { const r = await fetch(new URL(p, self.registration.scope), { cache: "no-cache" }); if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.json(); };

async function look() {
  const a = await kv.get("alerts");
  if (!a) return;
  const root = a.lang === "hi" ? "hi/" : "";
  setTable(a.lang === "hi" ? await json("data/hi.json") : null);
  const { jobs } = await json(`${root}data/jobs.json`);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const { out, told } = messages({ known: a.known, saved: refreshSaved(a.saved, jobs) || a.saved, told: (await kv.get("told")) || {}, fits: fitting(buildProfile(a.form), jobs, today), today });
  const url = new URL(`${root}saved.html`, self.registration.scope).href;
  for (const m of out) await self.registration.showNotification(m.title, { body: m.body, tag: m.tag, lang: a.lang, icon: "icon-192.png", data: url });
  if (out.length) await kv.set("told", told);
}
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("periodicsync", (e) => { if (e.tag === "new-jobs") e.waitUntil(look()); });
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window" }).then((l) => { const c = l.find((x) => x.url.split("#")[0] === e.notification.data); return c ? c.focus() : self.clients.openWindow(e.notification.data); }));
});

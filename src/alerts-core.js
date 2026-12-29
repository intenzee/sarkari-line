// Which jobs are news for a person. Pure functions: no page, no network, no clock.
import { daysBetween, matchAll, niceDate } from "./engine.js";
import { tr } from "./i18n.js";

/** Jobs a person can apply for now or soon. "sure" is false when something still needs confirming. */
export function fitting(profile, jobs, today) {
  const m = matchAll(profile, jobs, today);
  const soon = m.upcoming.filter((r) => r.posts[0].verdict !== "not_eligible");
  return [...m.eligible, ...m.confirm, ...soon].map((r) => ({ id: r.job.id, title: r.job.title, org: r.job.org, closes: r.job.closes, opens: r.job.opens, sure: r.posts[0].verdict === "eligible" }));
}

/**
 * Remembers which fitting jobs were seen first on which day.
 * With no memory yet, today's jobs are the starting point and none of them is news.
 */
export function learn(memory, fits, today) {
  const known = {}, first = !memory;
  for (const { id } of fits) known[id] = memory?.known[id] ?? (first ? "" : today);
  const unread = [...new Set([...(memory?.unread || []), ...(first ? [] : fits.filter((f) => memory.known[f.id] === undefined).map((f) => f.id))])].filter((id) => id in known);
  return { known, unread };
}
/** Jobs that appeared in the last two weeks, newest first. */
export const recent = (memory, fits, today) => fits.filter((f) => memory.known[f.id] && daysBetween(memory.known[f.id], today) <= 14)
  .sort((a, b) => memory.known[b.id].localeCompare(memory.known[a.id]) || a.closes.localeCompare(b.closes));

/** Last dates can be extended, so saved jobs follow the job list. Returns null when nothing changed. */
export function refreshSaved(saved, jobs) {
  let changed = false;
  const now = new Map(jobs.map((j) => [j.id, j.closes])), out = {};
  for (const [id, s] of Object.entries(saved)) { const c = now.get(id); if (c && c !== s.c) { changed = true; out[id] = { ...s, c }; } else out[id] = s; }
  return changed ? out : null;
}
/** Saved jobs not applied for yet, 3 days before the last date and again on the last two days. */
export const closing = (saved, today) => Object.values(saved).filter((s) => s.step === 0).map((s) => ({ ...s, left: daysBetween(today, s.c) }))
  .filter((s) => s.left >= 0 && s.left <= 3).map((s) => ({ ...s, key: `${s.id} ${s.c} ${s.left <= 1 ? 1 : 3}` }));

const names = (list) => { const t = list.slice(0, 3).map((x) => x.title || x.t).join("; "); return list.length > 3 ? tr`${t} and ${list.length - 3} more` : t; };

/** What a background check should say. `told` holds what was already said, so nothing is said twice. */
export function messages({ known, saved, told, fits, today }) {
  const fresh = fits.filter((f) => known[f.id] === undefined && !told[f.id]), due = closing(saved, today).filter((s) => !told[s.key]), out = [];
  if (fresh.length) {
    const sure = fresh.some((f) => f.sure), n = fresh.length;
    const title = n === 1 ? (sure ? tr("1 new job fits you") : tr("1 new job may fit you")) : fresh.every((f) => f.sure) ? tr`${n} new jobs fit you` : tr`${n} new jobs may fit you`;
    out.push({ tag: "new", title, body: n === 1 ? `${fresh[0].title}, ${fresh[0].org}. ${tr`Last date ${niceDate(fresh[0].closes)}`}` : names([...fresh].sort((a, b) => b.sure - a.sure)) });
  }
  if (due.length) out.push({ tag: "closing", title: due.length === 1 ? tr("A job you saved closes soon") : tr`${due.length} jobs you saved close soon`, body: due.length === 1 ? `${due[0].t}. ${tr`Last date ${niceDate(due[0].c)}`}` : names(due) });
  return { out, told: { ...told, ...Object.fromEntries([...fresh.map((f) => [f.id, today]), ...due.map((s) => [s.key, today])]) } };
}

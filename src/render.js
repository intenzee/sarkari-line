// Small HTML pieces used both by the page builder and in the browser. Everything from data goes through esc().
import { niceDate } from "./engine.js";
import { tr } from "./i18n.js";
import { CATEGORIES, STATES, labelOf } from "./options.js";

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
/** A notice that is a web page, not a file, so the button does not promise a PDF. */
export const isPage = (u) => /\.html?$|\/index\.php\?|\/advertisements$/i.test(u || "");
export const safeUrl = (u) => (/^https?:\/\//i.test(u || "") ? u : "");
export const count = (n, one, many = one + "s") => `${n.toLocaleString("en-IN")} ${tr(n === 1 ? one : many)}`;
export const langOf = (t) => (/[\u0900-\u097f]/.test(t) ? "hi" : /[\u0980-\u09ff]/.test(t) ? "bn" : /[\u0a00-\u0a7f]/.test(t) ? "pa" : /[\u0a80-\u0aff]/.test(t) ? "gu" : /[\u0b00-\u0b7f]/.test(t) ? "or" : /[\u0b80-\u0bff]/.test(t) ? "ta" : /[\u0c00-\u0c7f]/.test(t) ? "te" : /[\u0c80-\u0cff]/.test(t) ? "kn" : /[\u0d00-\u0d7f]/.test(t) ? "ml" : "");
export const langAttr = (t) => { const l = langOf(t); return l ? ` lang="${l}"` : ""; };

/** One entry per section. `line` is the colour class. */
export const SECTIONS = {
  job: { name: "Jobs", page: "jobs.html", line: "job" },
  admit: { name: "Admit cards", page: "admit-cards.html", line: "admit" },
  result: { name: "Results", page: "results.html", line: "result" },
  key: { name: "Answer keys", page: "answer-keys.html", line: "key" },
  exam: { name: "Exam dates", page: "exam-dates.html", line: "exam" },
  admission: { name: "Admissions", page: "admissions.html", line: "admission" },
  syllabus: { name: "Syllabus and papers", page: "syllabus.html", line: "syllabus" },
};

export const QUALS = [["none", "No minimum schooling"], ["8", "8th pass"], ["10", "10th pass"], ["12", "12th pass"], ["iti", "ITI"], ["diploma", "Diploma"], ["degree", "Graduate"], ["pg", "Postgraduate"]];
export const qualsOf = (job) => job.q || [...new Set((job.posts || []).flatMap((p) => (p.edu || job.edu).anyOf.map((a) => a.need)))].sort((a, b) => QUALS.findIndex(([k]) => k === a) - QUALS.findIndex(([k]) => k === b));
/** States a job is meant for: its own state, or the states that can apply. */
export const statesOf = (job) => [...new Set([job.state, ...(job.domicile?.mode === "required" ? job.domicile.states : [])].filter(Boolean))];

const OFFICIAL = /(\.|^)(gov|nic|ac|res|edu)\.in$|\.bank\.in$/;
const base = (h) => h.replace(/^www\d?\./, "").split(".").slice(-2).join(".");
/** The host name, when a link on an official page leads to some other website. */
export function otherHost(url, siteUrl) {
  let h; try { h = new URL(url).hostname; } catch { return ""; }
  return OFFICIAL.test(h) || (siteUrl && base(h) === base(new URL(siteUrl).hostname)) ? "" : h.replace(/^www\./, "");
}

export const noticeDate = (n) => (!n.d ? tr("Date not shown on the official page") : n.m ? `${niceDate(n.d).replace(/^\d+ /, "")}` : niceDate(n.d));

export function noticeItem(n, site) {
  const host = otherHost(n.u, site?.url), state = site?.state && labelOf(STATES, site.state);
  return `<li class="notice"${n.e ? ` data-closes="${n.e}"` : ""}><a href="${esc(safeUrl(n.u))}" target="_blank" rel="noopener noreferrer"${langAttr(n.t)}>${esc(n.t)}</a>`
    + `<p class="meta"><span>${esc(site?.name || n.s)}</span>${state && !site.name.includes(state) ? `<span>${esc(state)}</span>` : ""}<span>${noticeDate(n)}</span>${n.e ? `<span>${tr`On that page until ${niceDate(n.e)}`}</span>` : ""}${host ? `<span>${tr`Goes to ${esc(host)}`}</span>` : ""}</p></li>`;
}

export const jobHref = (j, root = "") => (j.posts ? `${root}job/${j.id}.html` : safeUrl(j.notice));
/** One job in a list. Works for fully checked jobs (with posts) and for listed ones. */
export function jobItem(j, root = "") {
  const checked = !!j.posts, href = jobHref(j, root), quals = qualsOf(j);
  const save = JSON.stringify({ id: j.id, t: j.title, o: j.org, c: j.closes, u: checked ? `job/${j.id}.html` : href });
  return `<li class="job" data-closes="${j.closes}"${j.opens ? ` data-opens="${j.opens}"` : ""} data-q="${quals.join(" ")}" data-states="${statesOf(j).join(" ")}" data-level="${esc(j.level)}" data-checked="${checked ? 1 : 0}"${j.work?.length ? ` data-work="${j.work.join(" ")}"` : ""}${j.en ? ` data-en="${esc(j.en)}"` : ""}>`
    + `<a class="title" href="${esc(href)}"${checked ? "" : ' target="_blank" rel="noopener noreferrer"'}>${esc(j.title)}</a><p class="org">${esc(j.org)}</p>`
    + `<p class="meta">${j.vacancies ? `<span>${count(j.vacancies, "vacancy", "vacancies")}</span>` : ""}${quals.length ? `<span>${quals.map((q) => esc(labelOf(QUALS, q))).join(", ")}</span>` : ""}${checked ? "" : `<span class="unchecked">${tr("Rules not checked yet. Opens the notice.")}</span>`}</p>`
    + (j.note && !checked ? `<p class="meta">${esc(j.note)}</p>` : "")
    + `<p class="when"><strong>${tr`Last date ${niceDate(j.closes)}`}</strong><span data-left="${j.closes}"${j.opens ? ` data-from="${j.opens}"` : ""}></span></p>`
    + `<button type="button" class="save" data-save="${esc(save)}" aria-pressed="false" aria-label="${tr`Save ${esc(j.title)}`}">${tr("Save")}</button></li>`;
}

// ---------- plain words for the age rules on a job page ----------
export function ageText(a) {
  if (!a) return tr("See the notice");
  if (a.unstated) return tr("No figure in the notice");
  if (a.bornFrom && !a.max) return a.bornTo ? tr`Born ${niceDate(a.bornFrom)} to ${niceDate(a.bornTo)}` : tr`Born on or after ${niceDate(a.bornFrom)}`;
  const max = a.max ? (a.notCompleted ? tr`below ${a.max}` : tr`up to ${a.max}`) : tr("no upper limit given");
  return `${a.min ? tr`${a.min} years, ` : ""}${max}${a.on ? tr` (on ${niceDate(a.on)})` : ""}`;
}
export function relaxText(r, a) {
  if (!r) return [tr("The notice says who gets extra years.")];
  if (r.none) return [tr("The notice gives no extra years.")];
  const out = [], groups = new Map();
  for (const [k] of CATEGORIES) if (r[k]) groups.set(r[k], [...(groups.get(r[k]) || []), k]);
  for (const [n, who] of groups) out.push(tr`${who.join(", ")}: ${n} more years`);
  if (a?.maxFor) { const g = new Map(); for (const [k, v] of Object.entries(a.maxFor)) g.set(v, [...(g.get(v) || []), k]); for (const [v, who] of g) out.push(tr`${who.join(", ")}: up to ${v} years`); }
  if (r.women) out.push(tr`Women: ${r.women} more years`);
  if (r.PwBD) out.push(r.pwbd === "max" ? tr`People with disabilities: ${r.PwBD} more years in all` : tr`People with disabilities: ${r.PwBD} more years`);
  if (r.esm) out.push(r.esm.type === "service" ? tr`Ex-servicemen: years of service plus ${r.esm.plus}` + (r.esm.cap ? tr`, up to ${r.esm.cap}` : "") : r.esm.type === "nolimit" ? tr("Ex-servicemen: no upper age limit") : r.esm.type === "flat" ? tr`Ex-servicemen: ${r.esm.years} more years` : tr("Ex-servicemen: a separate limit in the notice"));
  if (typeof r.widow === "string") out.push(r.widow);
  if (r.reservedOnly) out.push(tr("Extra years for a category apply only where a seat is reserved for it."));
  if (r.stateOnly) out.push(tr`Category rules apply only to residents of ${[r.stateOnly, ...(r.alsoStates || [])].map((s) => labelOf(STATES, s)).join(tr(" and "))}.`);
  if (r.unclear) out.push(tr("Please confirm: the notice does not give every figure."));
  return out.length ? out : [tr("The notice gives no extra years we could list.")];
}
export const seatText = (s) => (s ? CATEGORIES.filter(([k]) => s[k]).map(([k]) => `${k} ${s[k]}`).join(", ") : "");

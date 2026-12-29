// Searches jobs, exams and every notice at once.
import { $, freshen, load, markSaved, today } from "./common.js";
import { SECTIONS, count, esc, jobItem, noticeItem } from "./render.js";
import { searchList } from "./search.js";
import { niceDate, statusOn } from "./engine.js";
import { STATES, labelOf } from "./options.js";
import { tr } from "./i18n.js";

const q = (new URLSearchParams(location.search).get("q") || "").trim().slice(0, 100), out = $("#found"), say = $("#foundn");
$("#fq").value = q;
if (q) {
  say.textContent = tr("Searching…");
  try {
    const kinds = Object.keys(SECTIONS), [list, sites, ...lists] = await Promise.all([load("list.json"), load("sites.json"), ...kinds.map((k) => load(`n-${k}.json`))]);
    const state = (s) => (s ? `${labelOf(STATES, s)} ${STATES.find(([k]) => k === s)[1]}` : "");
    const jobs = searchList(list.jobs.filter((j) => statusOn(j, today()) !== "closed"), q, (j) => `${j.title} ${j.org} ${state(j.state)} ${j.posts?.join(" ") || ""} ${j.en || ""} job recruitment`);
    const exams = searchList(list.exams.filter((e) => (e.end || e.start) >= today()), q, (e) => `${e.title} ${e.org} ${e.en || ""} exam date`);
    const found = kinds.map((k, i) => [k, searchList(lists[i].filter((n) => !(n.e < today())), q, (n) => `${n.t} ${sites[n.s]?.name} ${state(sites[n.s]?.state)} ${SECTIONS[k].name}`)]).filter(([, l]) => l.length);
    const total = jobs.length + exams.length + found.reduce((n, [, l]) => n + l.length, 0);
    say.textContent = total ? tr`${count(total, "result")} for “${q}”` : tr`Nothing found for “${q}”. Try one word, such as the exam name.`;
    const more = (k, l) => (l.length > 8 ? `<p><a href="${SECTIONS[k].page}${k === "job" ? "" : `?q=${encodeURIComponent(q)}`}">${tr`All ${l.length} in ${tr(SECTIONS[k].name)}`}</a></p>` : "");
    out.innerHTML = (jobs.length ? `<section class="job"><h2>${tr("Jobs you can open now")}</h2><ul class="jobs">${jobs.slice(0, 12).map((j) => jobItem(j)).join("")}</ul>${jobs.length > 12 ? `<p><a href="jobs.html?q=${encodeURIComponent(q)}">${tr`All ${jobs.length} jobs`}</a></p>` : ""}</section>` : "")
      + (exams.length ? `<section class="exam"><h2>${tr("Exam calendar")}</h2><ul class="notices">${exams.map((e) => `<li class="notice"><a href="exam-dates.html">${esc(e.title)}</a><p class="meta"><span>${esc(e.org)}</span><span>${niceDate(e.start)}</span></p></li>`).join("")}</ul></section>` : "")
      + found.map(([k, l]) => `<section class="${SECTIONS[k].line}"><h2>${tr(k === "job" ? "Job notices" : SECTIONS[k].name)}</h2><ul class="notices">${l.slice(0, 8).map((n) => noticeItem(n, sites[n.s])).join("")}</ul>${more(k, l)}</section>`).join("");
    freshen(out); markSaved(out);
  } catch { say.textContent = tr("The search did not load. Check your connection and try again."); }
}

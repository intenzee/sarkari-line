// Facts about a page in the form search engines read (schema.org, as JSON-LD).
import { niceDate, statusOn } from "../src/engine.js";
import { STATES } from "../src/options.js";
import { tr } from "../src/i18n.js";
import { ageText, esc, relaxText } from "../src/render.js";

/** A script tag that holds data only. "<" is escaped so no text can end the tag early. */
export const ldTag = (x) => `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", ...x }).replace(/</g, "\\u003c")}</script>`;

/** The path to a page: [[name, full address], ...]. */
export const crumbs = (list) => ({ "@type": "BreadcrumbList", itemListElement: list.map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) });

/** "5:30 pm" on a date, as Indian time. Without a clear time it is the end of that day. */
export function lastMoment(date, time = "") {
  const m = /^(\d{1,2}):(\d{2}) (am|pm)$/.exec(time);
  const clock = m ? `${String((+m[1] % 12) + (m[3] === "pm" ? 12 : 0)).padStart(2, "0")}:${m[2]}:00` : "23:59:59";
  return `${date}T${clock}+05:30`;
}

/**
 * A job for Google's job search, or null.
 * Google wants one job per page and the real date the employer posted it, so a job without them gets nothing.
 * Voluntary work and panels paid by the case are not jobs in that sense. `kind` is the English kind of the job.
 */
export function jobPosting(j, today, kind = j.kind) {
  if (j.posts.length !== 1 || !j.posted || j.dateDoubt || /^(Voluntary|Panel)/.test(kind) || statusOn(j, today) === "closed") return null;
  const p = j.posts[0], list = (l) => `<ul>${l.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`;
  const facts = [
    ...(j.vacancies ? [[tr("Vacancies"), j.vacancies]] : []), [tr("Kind of job"), j.kind], [tr("Form closes"), `${niceDate(j.closes)}${j.closesTime ? `, ${j.closesTime}` : ""}`],
    [tr("Education"), (p.edu || j.edu).text], [tr("Age"), ageText(p.age || j.age)], ...(j.domicile ? [[tr("State"), j.domicile.text]] : []), ...(j.language ? [[tr("Language"), j.language.text]] : []),
  ];
  const checks = [...new Set([...(j.needs || []), ...(p.needs || []), ...(j.checks || []), ...(p.checks || [])])];
  const state = STATES.find(([k]) => k === j.state)?.[1];
  return {
    "@type": "JobPosting", title: j.title,
    description: `<p>${esc(`${j.title}, ${j.org}`)}</p>${list(facts.map(([k, v]) => `${k}: ${v}`))}<p>${esc(tr("Extra years"))}</p>${list(relaxText(p.relax || j.relax, p.age || j.age))}${checks.length ? `<p>${esc(tr("Check before you apply"))}</p>${list(checks)}` : ""}${j.notes?.length ? `<p>${esc(tr("Also in the notice"))}</p>${list(j.notes)}` : ""}`,
    datePosted: j.posted, validThrough: lastMoment(j.closes, j.closesTime),
    hiringOrganization: { "@type": "Organization", name: j.org },
    jobLocation: { "@type": "Place", address: { "@type": "PostalAddress", ...(state ? { addressRegion: tr(state) } : {}), addressCountry: "IN" } },
    ...(j.vacancies ? { totalJobOpenings: j.vacancies } : {}), directApply: false,
  };
}

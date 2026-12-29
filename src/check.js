import { CATEGORIES, DEGREES, DIPLOMAS, GENDERS, LEVELS, PGS, STATES, STREAMS12, TRADES, labelOf } from "./options.js";
import { ageOn, buildProfile, daysBetween, isValidDate, matchAll, niceDate, shareText, statusOn } from "./engine.js";
import { isPage, langOf, safeUrl } from "./render.js";
import { STALE_AFTER_DAYS } from "./site.js";
import { answers as store, markSaved, share as shareIt, today as todayInIndia } from "./common.js";
import { tr } from "./i18n.js";
import { forget, restart } from "./watch.js";

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const form = $("#form"), out = $("#results");

/** Builds an element. Text always goes in as text, never as HTML. */
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? "" : v);
  }
  el.append(...kids.flat().filter((x) => x != null && x !== false));
  return el;
}
const link = (href, text, cls) => (safeUrl(href) ? h("a", { href, target: "_blank", rel: "noopener noreferrer", class: cls }, text) : null);
const plural = (n, one, many = one + "s") => `${n.toLocaleString("en-IN")} ${tr(n === 1 ? one : many)}`;

// ---------- form ----------
const fill = (sel, first, list) => sel.replaceChildren(h("option", { value: "" }, tr(first)), ...list.map(([v, t]) => h("option", { value: v }, tr(t))));
const range = (a, b) => Array.from({ length: Math.abs(b - a) + 1 }, (_, i) => a + (b > a ? i : -i));
const two = (n) => String(n).padStart(2, "0");

function setUpForm() {
  const thisYear = Number(todayInIndia().slice(0, 4));
  fill(form.day, "Day", range(1, 31).map((d) => [two(d), String(d)]));
  fill(form.month, "Month", "January February March April May June July August September October November December".split(" ").map((m, i) => [two(i + 1), m]));
  fill(form.year, "Year", range(thisYear - 13, thisYear - 70).map((y) => [y, String(y)]));
  for (const [name, list] of [["state", STATES], ["level", LEVELS], ["stream", STREAMS12], ["iti", TRADES], ["diploma", DIPLOMAS], ["degree", DEGREES], ["pg", PGS]])
    fill(form.elements[name], "Choose", list);
  for (const [name, list] of [["gender", GENDERS], ["category", CATEGORIES]])
    $(`[data-radios=${name}]`).append(...list.map(([v, t]) => h("label", {}, h("input", { type: "radio", name, value: v }), h("span", {}, tr(t)))));
  form.addEventListener("change", (e) => { showFields(); hideError(e.target); });
  form.addEventListener("submit", (e) => { e.preventDefault(); submit(true); });
  $("#edit").addEventListener("click", () => { collapse(false); $("#form-title").scrollIntoView(); form.day.focus({ preventScroll: true }); });
  $("#clear").addEventListener("click", clearAnswers);
}

/** Shows only the education questions that fit the chosen level. */
function showFields() {
  const level = form.level.value;
  for (const el of $$("[data-for]", form)) {
    const extra = el.dataset.also && form.elements[el.dataset.also];
    const extraOn = extra && extra.checked && !extra.closest("[data-for]").hidden;
    el.hidden = !(el.dataset.for.split(" ").includes(level) || extraOn);
  }
  const none = $("option[value=none]", form.stream);
  none.hidden = none.disabled = level === "12";
  if (level === "12" && form.stream.value === "none") form.stream.value = "";
}

function readForm() {
  const v = (n) => form.elements[n].value;
  const f = { dob: `${v("year")}-${v("month")}-${v("day")}` };
  for (const n of ["gender", "category", "state", "level", "stream", "iti", "diploma", "degree", "pg"]) f[n] = v(n);
  for (const n of ["hasIti", "hasDiploma", "pwbd", "esm"]) f[n] = form.elements[n].checked;
  return f;
}

function errorsIn(f) {
  const e = {};
  if (!isValidDate(f.dob)) e.dob = f.dob.length === 10 ? tr("This date does not exist. Check the day and month.") : tr("Choose the day, month and year.");
  for (const [n, msg] of Object.entries({ gender: tr("Choose one."), category: tr("Choose one."), state: tr("Choose your home state."), level: tr("Choose your highest completed education.") })) if (!f[n]) e[n] = msg;
  for (const n of ["pg", "degree", "stream", "diploma", "iti"]) if (!form.elements[n].closest("[data-for]").hidden && !f[n]) e[n] = tr("Choose one. Pick “Other” if yours is not listed.");
  return e;
}
const setError = (name, msg) => {
  const p = $(`#e-${name}`); p.textContent = msg || ""; p.hidden = !msg;
  $$(name === "dob" ? "#f-dob select" : `[name=${name}]`, form).forEach((x) => { x.toggleAttribute("aria-invalid", false); if (msg) { x.setAttribute("aria-invalid", "true"); x.setAttribute("aria-describedby", p.id); } });
};
const hideError = (el) => { const n = ["day", "month", "year"].includes(el.name) ? "dob" : el.name; if ($(`#e-${n}`)) setError(n); };

function restore(f) {
  const [y, m, d] = String(f.dob).split("-");
  form.year.value = y; form.month.value = m; form.day.value = d;
  for (const n of ["state", "level", "stream", "iti", "diploma", "degree", "pg"]) form.elements[n].value = f[n] || "";
  for (const n of ["gender", "category"]) $$(`[name=${n}]`, form).forEach((r) => { r.checked = r.value === f[n]; });
  for (const n of ["hasIti", "hasDiploma", "pwbd", "esm"]) form.elements[n].checked = !!f[n];
  showFields();
}

function collapse(on) {
  form.hidden = on; $("#summary").hidden = !on;
  document.body.classList.toggle("answered", on);
}

function summarise(f) {
  const top = { pg: labelOf(PGS, f.pg), degree: labelOf(DEGREES, f.degree), diploma: tr`Diploma: ${labelOf(DIPLOMAS, f.diploma)}`, iti: tr`ITI: ${labelOf(TRADES, f.iti)}` }[f.level] || labelOf(LEVELS, f.level);
  return [tr`${ageOn(f.dob, todayInIndia()).years} years old`, labelOf(GENDERS, f.gender), f.category === "UR" ? tr("General") : f.category, labelOf(STATES, f.state), top, f.pwbd && tr("Disability"), f.esm && tr("Ex-serviceman")].filter(Boolean).join(" · ");
}

function submit(move) {
  const f = readForm(), errors = errorsIn(f);
  for (const n of ["dob", "gender", "category", "state", "level", "pg", "degree", "stream", "diploma", "iti"]) setError(n, errors[n]);
  const first = Object.keys(errors)[0];
  if (first) { if (move) (first === "dob" ? form.day : $(`[name=${first}]`, form)).focus(); return; }
  const changed = JSON.stringify(store.get()) !== JSON.stringify(f);
  store.set(f);
  if (changed) restart().catch(() => { /* offline */ });
  $("#clear").hidden = false;
  $("#summary-text").textContent = summarise(f);
  collapse(true);
  renderResults(f);
  if (move) { out.focus({ preventScroll: true }); scrollTo({ top: Math.max(0, out.getBoundingClientRect().top + scrollY - 16) }); }
}

function clearAnswers() {
  store.clear(); forget(); form.reset(); showFields(); $("#clear").hidden = true;
  collapse(false); renderHint(); scrollTo({ top: 0 });
}

// ---------- results ----------
let data, today;
const MARK = { yes: "✓", maybe: "?", no: "✕" };
const SAY = { yes: tr("Yes"), maybe: tr("Please confirm"), no: tr("No") };

function deadline(job) {
  const left = daysBetween(today, job.closes);
  const when = left === 0 ? tr("today") : left === 1 ? tr("tomorrow") : tr`${left} days left`;
  return h("p", { class: `deadline${left <= 3 ? " soon" : ""}` }, h("strong", {}, job.opens && job.opens > today ? tr`Opens ${niceDate(job.opens)}, last date ${niceDate(job.closes)}` : tr`Last date ${niceDate(job.closes)}`), `${job.closesTime ? `, ${job.closesTime}` : ""} (${when})`);
}

function quote(job, src) {
  if (!src?.t) return null;
  const lang = langOf(src.t) || (src.en ? "hi" : "en");
  return h("div", { class: "quote" },
    h("q", { lang }, h("mark", {}, src.t)),
    src.en && h("span", { class: "en" }, tr`In English: ${src.en}`),
    link(`${src.u || job.notice}#page=${src.p}`, tr`Official notice, page ${src.p}`));
}

const say = (r) => (r.rule === "extra" ? tr`To confirm: ${r.text}` : r.text);
const reasonList = (job, rows) => h("ul", { class: "reasons" }, rows.map((r) =>
  h("li", { class: r.state }, h("span", { class: "sign", role: "img", "aria-label": SAY[r.state] }, MARK[r.state]), h("div", {}, h("p", {}, say(r)), quote(job, r.src)))));

/** Posts with the same answers and reasons are shown once. */
function groupPosts(posts) {
  const groups = new Map();
  for (const p of posts) {
    const key = JSON.stringify([p.verdict, p.reasons, p.checks]);
    if (!groups.has(key)) groups.set(key, { ...p, names: [] });
    groups.get(key).names.push(p.post);
  }
  return [...groups.values()];
}
const postName = (p) => `${p.name}${p.vacancies ? ` (${plural(p.vacancies, "post")})` : ""}`;

function postBlock(job, g, showName) {
  return h("div", { class: "post" },
    showName && h("h4", {}, g.names.map(postName).join("; "), g.verdict === "confirm" && h("span", { class: "tag" }, tr("Please confirm"))),
    reasonList(job, g.reasons),
    g.checks.length > 0 && h("div", { class: "checks" }, h("p", {}, tr("Before you apply, check:")), h("ul", {}, g.checks.map((c) => h("li", {}, c)))));
}

function card(r, open) {
  const { job } = r, best = r.posts[0].verdict;
  const shown = r.posts.filter((p) => p.verdict !== "not_eligible");
  const list = best === "not_eligible" ? [r.posts[0]] : shown;
  const fit = r.posts.filter((p) => p.verdict === best && best !== "not_eligible");
  const missed = r.posts.length - shown.length;
  const groups = groupPosts(list);
  const main = best === "not_eligible" ? r.posts[0].misses[0] : best === "confirm" ? r.posts[0].reasons.find((x) => x.state === "maybe") : null;
  const more = best === "confirm" ? r.posts[0].reasons.filter((x) => x.state === "maybe").length - 1 : 0;
  return h("li", { class: `card ${best}` },
    h("h3", {}, h("a", { href: `job/${job.id}.html` }, job.title)), h("p", { class: "org" }, job.org),
    h("p", { class: "facts" }, h("span", {}, job.kind), job.vacancies && h("span", {}, `${plural(job.vacancies, "vacancy", "vacancies")}${r.posts.length > 1 ? tr(" in all") : ""}`)),
    deadline(job),
    job.dateDoubt && h("p", { class: "main maybe" }, tr`Please confirm: ${job.dateDoubt}`),
    job.closesNote && h("p", { class: "note" }, job.closesNote),
    r.posts.length > 1 && fit.length > 0 && h("p", { class: "fits" }, `${best === "eligible" ? tr("You fit") : tr("Possible")}: `, fit.slice(0, 3).map((p) => postName(p.post)).join("; "), fit.length > 3 && tr` and ${fit.length - 3} more`),
    main && h("p", { class: `main ${main.state}` }, say(main), more > 0 && tr` (and ${plural(more, "more thing")} to confirm)`),
    h("details", { open },
      h("summary", {}, best === "eligible" ? tr("Why you qualify") : best === "confirm" ? tr("What to confirm") : tr("Why not")),
      groups.map((g) => postBlock(job, g, r.posts.length > 1)),
      missed > 0 && best !== "not_eligible" && h("p", { class: "note" }, tr`You do not qualify for ${plural(missed, "other post")} in this notice.`),
      best === "not_eligible" && r.posts.length > 1 && h("p", { class: "note" }, tr`This is the closest of ${r.posts.length} posts in the notice.`),
      r.notes.map((n) => h("p", { class: "note" }, n)),
      job.opensNote && h("p", { class: "note" }, job.opensNote)),
    h("p", { class: "links" }, link(job.apply, best === "not_eligible" ? tr("Official site") : tr("Apply on official site"), best === "not_eligible" ? "" : "apply"), link(job.notice, tr(isPage(job.notice) ? "Read notice" : "Read notice (PDF)")), link(job.extraNotice, tr("Later official update (PDF)")),
      h("button", { type: "button", class: "save", "aria-pressed": "false", "aria-label": tr`Save ${job.title}`, "data-save": JSON.stringify({ id: job.id, t: job.title, o: job.org, c: job.closes, u: `job/${job.id}.html` }) }, tr("Save"))));
}

const section = (title, help, list, cls) => list.length > 0 && h("section", { class: cls }, h("h2", {}, title, h("span", { class: "n" }, list.length)), help && h("p", { class: "muted" }, help), h("ul", { class: "cards" }, list.map((r) => card(r, false))));

function staleNote() {
  const age = daysBetween(data.checkedOn, today);
  return age > STALE_AFTER_DAYS && h("p", { class: "stale" }, tr`This list was last checked ${age} days ago. New jobs may be missing, and dates may have changed.`);
}

function renderResults(f) {
  const m = matchAll(buildProfile(f), data.jobs, today);
  const n = m.eligible.length, app = m.eligible.filter((r) => r.job.kind === "Apprenticeship").length;
  const open = data.jobs.filter((j) => statusOn(j, today) === "open").length;
  out.replaceChildren(...[
    h("div", { class: "score" },
      h("h2", {}, n ? h("span", {}, tr("You qualify for "), h("mark", {}, String(n)), tr(n === 1 ? " open job" : " open jobs")) : tr("No sure match today")),
      h("p", {}, [app ? `${app === n ? (n === 1 ? tr("It is an apprenticeship") : tr("All are apprenticeships")) : `${plural(app, "is an apprenticeship", "are apprenticeships")}`}${tr(". ")}` : "", m.confirm.length ? `${tr`${n ? plural(m.confirm.length, "more job") : plural(m.confirm.length, "job")} may fit once you confirm something.`} ` : "", tr`Based on your age, education, category and state, out of ${plural(open, "open recruitment")} we have checked.`].join("")),
      n > 0 && h("div", { class: "share" }, h("button", { type: "button", onclick: (e) => share(n, e.currentTarget) }, tr("Share this result")), h("span", { role: "status" }, tr("Shares only the number, not your answers.")))),
    h("p", { class: "told" }, h("a", { href: "saved.html#new" }, tr("Get told when a new job fits you"))),
    staleNote(),
    section(tr("You can apply"), tr("Closing soonest first."), m.eligible, "yes"),
    section(tr("Please confirm"), tr("Nothing rules you out, but the form did not ask something, or the notice is unclear."), m.confirm, "maybe"),
    section(tr("Opening soon"), tr("The form is not open yet, but you fit or may fit."), m.upcoming.filter((r) => r.posts[0].verdict !== "not_eligible"), "soon"),
    section(tr("Near misses"), tr("Only one rule stops you."), m.near, "no"),
    m.others.length > 0 && h("details", { class: "others" }, h("summary", {}, tr`${plural(m.others.length, "other open job")} you do not qualify for`), h("ul", { class: "cards" }, m.others.map((r) => card(r, false)))),
  ].filter(Boolean));
  markSaved(out);
}

function renderHint() {
  out.replaceChildren(h("p", { class: "muted" }, tr("Your matching jobs will show here.")));
}

const share = (n, button) => shareIt(shareText(n), location.origin + location.pathname, $("[role=status]", button.parentElement));

// ---------- start ----------
async function start() {
  setUpForm(); showFields();
  try {
    const res = await fetch("data/jobs.json");
    if (!res.ok) throw new Error(res.status);
    data = await res.json();
  } catch {
    out.replaceChildren(h("p", { class: "stale" }, tr("The job list did not load. Check your connection and reload the page.")));
    $(".go").disabled = true;
    return;
  }
  today = todayInIndia();
  const saved = store.get();
  if (saved?.dob && saved.level) {
    restore(saved);
    if (!Object.keys(errorsIn(readForm())).length) return submit(false);
  }
  renderHint();
}
start();

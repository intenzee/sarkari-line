// Builds the whole website into dist/. Run: npm run build
import { createHash } from "node:crypto";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { niceDate, statusOn } from "../src/engine.js";
import { STATES, labelOf } from "../src/options.js";
import { missing, setTable, tr } from "../src/i18n.js";
import { inPage, textsIn } from "./texts.mjs";
import { background } from "./bundle.mjs";
import { crumbs, jobPosting, ldTag } from "./schema.mjs";
import { WORK, mainWork, workOf } from "../src/work.js";
import { GOOGLE_FILE, GOOGLE_VERIFY, MADE_BY, PORTFOLIO_URL, SITE_NAME, SITE_URL } from "../src/site.js";
import { QUALS, SECTIONS, ageText, count, esc, isPage, jobItem, langAttr, noticeItem, qualsOf, relaxText, safeUrl, seatText, statesOf } from "../src/render.js";

const at = (p) => new URL(`../${p}`, import.meta.url);
const read = async (p) => JSON.parse(await readFile(at(p), "utf8"));
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
const [{ jobs: jobsIn, checkedOn }, { listed: listedIn }, { exams: examsIn }, { notices, collectedAt, status }, sources, { groups: links }, hindi] = await Promise.all(["data/jobs.json", "data/listed.json", "data/exams.json", "data/notices.json", "data/sources.json", "data/links.json", "data/hi.json"].map(read));
const sites = Object.fromEntries(sources.map((s) => [s.id, s]));
const collectedOn = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(collectedAt));

const byKind = Object.fromEntries(Object.keys(SECTIONS).map((k) => [k, notices.filter((n) => n.k === k)]));
const FIRST = 40;

// Fields of a job, a post or an exam that hold sentences for the reader. Quotes from notices are never translated.
const WORDS = new Set(["title", "org", "kind", "name", "text", "note", "closesTime", "closesNote", "opensNote", "dateDoubt", "pwbdNote", "doubt", "unstated", "widow", "needs", "checks", "notes"]);
/** A copy of the data in the current language. */
function inWords(x, key) {
  if (Array.isArray(x)) return x.map((v) => (typeof v === "string" ? (WORDS.has(key) ? tr(v) : v) : inWords(v, key)));
  if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, k === "src" ? v : typeof v === "string" && WORDS.has(k) ? tr(v) : inWords(v, k)]));
  return x;
}
const listStamp = createHash("sha256").update(JSON.stringify(jobsIn)).digest("hex").slice(0, 12); // changes when the checked jobs change
const kinds = Object.fromEntries(jobsIn.map((j) => [j.id, j.kind]));
const pages = [], changed = {}; // changed: the day the facts on a page were last read, for the sitemap
const latest = [checkedOn, collectedOn].sort().pop();
const origin = (u) => new URL(u).origin;
const put = (p, x) => writeFile(at(`dist/${p}`), JSON.stringify(x));
await rm(at("dist"), { recursive: true, force: true });

for (const LANG of ["en", "hi"]) {
const HI = LANG === "hi", DIR = HI ? "hi/" : "";
setTable(HI ? hindi : null);
// Hindi copies keep the English words too, so a search for "Constable" still works there.
const words = (all) => { const list = all.map((j) => ({ ...j, ...(j.posts || j.closes ? { work: workOf(j), main: mainWork(j) } : {}) })); return (HI ? list.map((j) => ({ ...inWords(j), en: [j.title, j.org, ...(j.posts || []).map((p) => p.name)].join(" ") })) : list); };
const jobs = words(jobsIn), listed = words(listedIn), exams = words(examsIn);
const live = [...jobs, ...listed].filter((j) => statusOn(j, today) !== "closed").sort((a, b) => a.closes.localeCompare(b.closes));
const openNow = live.filter((j) => statusOn(j, today) === "open");
const first = pages.length;

// ---------- page frame ----------
const NAV = ["job", "admit", "result", "key", "exam", "admission"];
const nav = (root, here) => [["check.html", tr("Can I apply?")], ...NAV.map((k) => [SECTIONS[k].page, tr(SECTIONS[k].name)]), ["tools.html", tr("Tools")], ["saved.html", tr("My jobs")]]
  .map(([p, t]) => `<li><a href="${root}${p}"${p === here ? ' aria-current="page"' : ""}>${t}</a></li>`).join("");
async function page(path, { title, desc, body, scripts = ["common"], line = "", here = path, root = path.includes("/") ? "../" : "", noindex = false, trail, data = [], mod }) {
  const files = HI ? `${root}../` : root, other = `${files}${HI ? "" : "hi/"}${path}`;
  const full = (p) => `${SITE_URL}/${DIR}${p.replace(/index\.html$/, "")}`;
  const facts = SITE_URL ? [...(trail ? [crumbs([[tr("Home"), full("index.html")], ...trail.map(([t, p]) => [t, full(p || path)])])] : []), ...data].map(ldTag).join("\n") : "";
  const by = safeUrl(PORTFOLIO_URL) ? `<a href="${esc(PORTFOLIO_URL)}">${esc(MADE_BY)}</a>` : esc(MADE_BY);
  const html = `<!doctype html>
<html lang="${HI ? "hi" : "en-IN"}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}${path === "index.html" ? "" : ` | ${esc(SITE_NAME)}`}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:type" content="website"><meta property="og:site_name" content="${esc(SITE_NAME)}"><meta property="og:locale" content="${HI ? "hi_IN" : "en_IN"}">
${noindex ? `<meta name="robots" content="noindex">\n` : ""}<meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src 'self' data: blob:; base-uri 'none'; form-action 'self'; object-src 'none'">
<meta name="referrer" content="no-referrer">
${GOOGLE_VERIFY && !HI && path === "index.html" ? `<meta name="google-site-verification" content="${esc(GOOGLE_VERIFY)}">\n` : ""}<meta name="color-scheme" content="light dark"><meta name="theme-color" content="#ffcf0d">
${SITE_URL ? `<meta property="og:url" content="${webAddress(DIR + path)}"><meta property="og:image" content="${webAddress("preview.png")}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">\n` : ""}${SITE_URL && !noindex ? `<link rel="canonical" href="${webAddress(DIR + path)}">\n<link rel="alternate" hreflang="en-IN" href="${webAddress(path)}">\n<link rel="alternate" hreflang="hi-IN" href="${webAddress(`hi/${path}`)}">\n` : ""}<link rel="icon" href="${files}icon.svg"><link rel="apple-touch-icon" href="${files}icon-192.png"><link rel="manifest" href="${root}app.webmanifest">
<link rel="stylesheet" href="${files}src/style.css">
${scripts.map((s) => `<script type="module" src="${files}src/${s}.js"></script>`).join("\n")}${facts ? `\n${facts}` : ""}
</head>
<body class="${line}" data-root="${root}" data-shared="${files}" data-jobs="${listStamp}">
<a class="skip" href="#main">${tr("Skip to content")}</a>
<p class="notgov">${tr("Not a government website. Always follow the official notice.")}</p>
<header class="bar">
<a class="brand" href="${root}index.html"><svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true"><path d="M3 14h22" stroke="currentColor" stroke-width="5"/><circle cx="14" cy="14" r="6.5" fill="#ffcf0d" stroke="currentColor" stroke-width="4"/></svg>${esc(SITE_NAME)}</a>
<nav class="wide" aria-label="${tr("Main")}"><ul>${nav(root, here)}</ul></nav>
<a class="lang" href="${other}" hreflang="${HI ? "en" : "hi"}" lang="${HI ? "en" : "hi"}">${HI ? "English" : "हिंदी"}</a>
<a class="find" href="${root}search.html">${tr("Search")}</a>
<details class="menu"><summary>${tr("Menu")}</summary><nav aria-label="${tr("Main menu")}"><ul>${nav(root, here)}</ul></nav></details>
</header>
<main id="main">
${body}
</main>
<footer>
<div class="foot">
<p>${tr("<strong>Before you apply or pay,</strong> read the official notice. Dates and rules can change. This site only points to official websites. It never asks for your name, phone number or money.")}</p>${HI ? "\n<p>हिंदी अनुवाद हमने किया है। कहीं फर्क लगे तो आधिकारिक सूचना ही सही मानें।</p>" : ""}
<ul class="footlinks"><li><a href="${root}states.html">${tr("Jobs by state")}</a></li><li><a href="${root}syllabus.html">${tr("Syllabus and papers")}</a></li><li><a href="${root}official.html">${tr("Official websites")}</a></li><li><a href="${root}saved.html#files">${tr("My CV and papers")}</a></li><li><a href="${root}about.html">${tr("How this site works")}</a></li></ul>
<p id="checked" data-jobs="${checkedOn}" data-notices="${collectedOn}">${tr`Job rules checked on ${niceDate(checkedOn)}. Official websites read on ${niceDate(collectedOn)}.`}</p>
<p>${tr`Made by ${by}`}</p>
</div>
</footer>
</body>
</html>
`;
  await writeFile(at(`dist/${DIR}${path}`), html);
  if (!noindex) { pages.push(DIR + path); if (mod) changed[DIR + path] = mod; }
}
const band = (h, p = "", extra = "") => `<div class="band"><div class="in"><h1>${h}</h1>${p ? `<p>${p}</p>` : ""}${extra}</div></div>`;
const options = (list, first) => `<option value="">${tr(first)}</option>${list.map(([v, t]) => `<option value="${esc(v)}">${esc(tr(t))}</option>`).join("")}`;
const statesIn = (list) => STATES.filter(([k]) => list.some((n) => sites[n.s]?.state === k));
const webAddress = (p) => esc(`${SITE_URL}/${p.replace(/index\.html$/, "")}`);
const GROUPS = [["central", "Central (SSC, UPSC and others)"], ["state", "State commissions"], ["police", "Police and forces"], ["railway", "Railway"], ["bank", "Bank"], ["psu", "PSU"], ["court", "High Courts and Supreme Court"], ["dcourt", "District courts"], ["district", "District offices"], ["entrance", "Entrance exams"], ["board", "School boards"], ["university", "Universities"]];

/** District websites are many, so long lists of websites leave them to the page of their state. */
const local = (s) => s.type === "table";

/** Job lists are drawn as a route: one stop for each last date. */
function route(list, root = "", level = "h2") {
  const days = new Map();
  for (const j of list) days.set(j.closes, [...(days.get(j.closes) || []), j]);
  return `<ol class="route">${[...days].map(([d, js]) => `<li class="stop" data-closes="${d}"><${level}>${niceDate(d)} <span class="left" data-left="${d}"></span></${level}><ul class="jobs">${js.map((j) => jobItem(j, root)).join("")}</ul></li>`).join("")}</ol>`;
}
const noticeList = (list, attrs = "") => `<ul class="notices"${attrs}>${list.map((n) => noticeItem(n, sites[n.s])).join("")}</ul>`;

/** A searchable list of notices. The first ones are in the page, the rest load when needed. */
const board = (kind, heading, help = "") => {
  const all = byKind[kind], gs = GROUPS.filter(([g]) => all.some((n) => sites[n.s]?.group === g));
  return `<section class="board" data-kind="${kind}" aria-labelledby="b-${kind}"><h2 id="b-${kind}">${tr(heading)}</h2>${help ? `<p class="muted">${tr(help)}</p>` : ""}
<form class="filters" role="search"><div><label for="q-${kind}">${tr("Search")}</label><input id="q-${kind}" name="q" type="search" autocomplete="off" placeholder="${tr("Exam, post or university")}"></div>
<div><label for="s-${kind}">${tr("State")}</label><select id="s-${kind}" name="state">${options(statesIn(all), "All of India")}</select></div>
<div><label for="g-${kind}">${tr("Type")}</label><select id="g-${kind}" name="group">${options(gs, "All types")}</select></div></form>
<p class="found" role="status">${count(all.length, "notice")}${tr(", newest first")}</p>${noticeList(all.slice(0, FIRST))}
<button type="button" class="more"${all.length > FIRST ? "" : " hidden"}>${tr("Show more")}</button></section>`;
};

await Promise.all(["data", "job", "state", "after", "work"].map((d) => mkdir(at(`dist/${DIR}${d}`), { recursive: true })));

// ---------- home ----------
const sign = (k, n = 6) => {
  const s = SECTIONS[k], per = {}; // at most two from one website, so one busy site cannot fill the list
  const list = byKind[k].filter((x) => x.d && x.t.length < 150 && (per[x.s] = (per[x.s] || 0) + 1) <= 2).slice(0, n);
  return `<section class="sign ${s.line}"><h2><a href="${s.page}">${tr(s.name)}</a></h2><ul>${list.map((x) => `<li><a href="${esc(safeUrl(x.u))}" target="_blank" rel="noopener noreferrer"${langAttr(x.t)}>${esc(x.t)}</a><span>${esc(sites[x.s].name)}${x.m ? "" : `, ${niceDate(x.d).replace(/ \d{4}$/, "")}`}</span></li>`).join("")}</ul><a class="all" href="${s.page}">${tr`All ${count(byKind[k].length, "notice")}`}</a></section>`;
};
const nextExams = exams.filter((e) => (e.end || e.start) >= today).slice(0, 6);
await page("index.html", { mod: latest, data: [{ "@type": "WebSite", name: SITE_NAME, url: `${SITE_URL}/`, inLanguage: ["en-IN", "hi-IN"] }],
  title: tr`${SITE_NAME}: government jobs, results and admit cards from official websites`,
  desc: tr("Open government jobs, results, admit cards, answer keys, exam dates and university notices in India, linked straight to the official website. Check which jobs you can apply for."),
  body: `<div class="hero"><div class="in"><div><h1>${tr("Government jobs, results and admit cards, linked to the official website")}</h1>
<form class="bigsearch" action="search.html" role="search"><label for="q">${tr("Search an exam, post, state or university")}</label><div><input id="q" name="q" type="search" autocomplete="off" required><button>${tr("Search")}</button></div></form></div>
<div class="ask"><h2>${tr("What can I apply for?")}</h2><p>${tr("Answer a few questions and see the jobs that fit your age, education, category and state.")}</p><a class="go" href="check.html">${tr("Check my jobs")}</a></div></div></div>
<div class="in">
<section class="job" aria-labelledby="closing"><div class="headrow"><h2 id="closing">${tr("Closing first")}</h2><a href="jobs.html">${tr`All ${count(live.length, "job")}`}</a></div>${route(openNow.slice(0, 5), "", "h3")}</section>
<div class="signs">${sign("admit")}${sign("result")}${sign("key")}
<section class="sign exam"><h2><a href="exam-dates.html">${tr("Exam dates")}</a></h2><ul>${nextExams.map((e) => `<li><a href="exam-dates.html">${esc(e.title)}</a><span>${esc(e.org)}, ${niceDate(e.start)}</span></li>`).join("")}</ul><a class="all" href="exam-dates.html">${tr("Full calendar")}</a></section>
${sign("admission")}${sign("job")}</div>
<section aria-labelledby="byq"><h2 id="byq">${tr("Jobs by education")}</h2><ul class="picks">${QUALS.filter(([q]) => live.some((j) => qualsOf(j).includes(q))).map(([q, t]) => `<li><a href="after/${q}.html">${tr(t)}<span>${live.filter((j) => qualsOf(j).includes(q)).length}</span></a></li>`).join("")}</ul></section>
<section aria-labelledby="byw"><h2 id="byw">${tr("Jobs by kind of work")}</h2><ul class="picks">${workLinks("")}</ul></section>
<section aria-labelledby="bys"><h2 id="bys">${tr("Jobs and results by state")}</h2><ul class="picks">STATE_LINKS</ul></section>
</div>`.replace("STATE_LINKS", () => stateLinks("")),
});

// ---------- states, education and kind of work ----------
function withWork(w) { return live.filter((j) => j.work.includes(w)); }
function workLinks(root) { return WORK.filter(([w]) => withWork(w).length).map(([w, t]) => `<li><a href="${root}work/${w}.html">${esc(tr(t))}<span>${withWork(w).length}</span></a></li>`).join(""); }
function inState(k) { return { js: live.filter((j) => statesOf(j).includes(k)), ns: notices.filter((n) => sites[n.s]?.state === k), ss: sources.filter((s) => s.state === k) }; }
function stateLinks(root) { return STATES.filter(([k]) => { const x = inState(k); return x.js.length || x.ns.length; }).map(([k, t]) => `<li><a href="${root}state/${k.toLowerCase()}.html">${esc(tr(t))}</a></li>`).join(""); }
const siteList = (l) => (l.length ? `<ul class="links">${l.map((s) => `<li><a href="${esc(safeUrl(new URL(s.url).origin))}" target="_blank" rel="noopener noreferrer">${esc(s.name)}</a></li>`).join("")}</ul>` : "");
for (const [k, label] of STATES) {
  const name = tr(label);
  const { js, ns, ss } = inState(k);
  if (!js.length && !ns.length) continue;
  const parts = Object.entries(SECTIONS).map(([kind, s]) => { const l = ns.filter((n) => n.k === kind); return l.length ? `<section class="${s.line}"><h2>${tr(s.name)}</h2>${noticeList(l.slice(0, 25))}${l.length > 25 ? `<p><a href="../${s.page}?state=${k}">${tr`All ${count(l.length, "notice")}`}</a></p>` : ""}</section>` : ""; }).join("");
  await page(`state/${k.toLowerCase()}.html`, {
    title: tr`${name} government jobs, results and admit cards`, desc: tr`Open government jobs, results, admit cards and university notices in ${name}, linked to the official websites.`, line: "job", here: "", mod: latest, trail: [[tr("Jobs by state"), "states.html"], [name]],
    body: `${band(esc(name), tr`${count(js.length, "open or coming job")} and ${count(ns.length, "official notice")} from ${esc(name)}. Central jobs are open to every state: <a href="../jobs.html">see all jobs</a>.`)}<div class="in">${js.length ? `<section class="job"><h2>${tr`Jobs in ${esc(name)}`}</h2>${route(js, "../", "h3")}</section>` : ""}${parts}${ss.length ? `<section><h2>${tr("Official websites")}</h2>${siteList(ss.filter((s) => !local(s)))}${ss.some(local) ? `<details class="others"><summary>${tr("District courts and district offices")}</summary>${siteList(ss.filter(local))}</details>` : ""}</section>` : ""}</div>`,
  });
}
await page("states.html", { title: tr("Government jobs and results by state"), desc: tr("Pick your state to see its government jobs, results, admit cards and university notices."), body: `${band(tr("Pick your state"))}<div class="in"><ul class="picks">${stateLinks("")}</ul></div>`, line: "job" });
for (const [q, t] of QUALS) {
  const js = live.filter((j) => qualsOf(j).includes(q));
  if (js.length) await page(`after/${q}.html`, { title: tr`Government jobs for ${tr(t)}`, desc: tr`${count(js.length, "government job")} in India that accept ${tr(t)}, with last dates and official notices.`, line: "job", here: "jobs.html", mod: checkedOn, trail: [[tr("Jobs"), "jobs.html"], [tr(t)]],
    body: `${band(tr`Government jobs: ${tr(t)}`, tr`${count(js.length, "recruitment has", "recruitments have")} at least one post for this level. Some also need a certain subject or trade.`)}<div class="in">${route(js, "../")}</div>` });
}
for (const [w, t] of WORK) {
  const js = withWork(w);
  if (js.length) await page(`work/${w}.html`, { title: tr`Government jobs: ${tr(t)}`, desc: tr`${count(js.length, "government job")} in India for this kind of work: ${tr(t)}. With last dates and official notices.`, line: "job", here: "jobs.html", mod: checkedOn, trail: [[tr("Jobs"), "jobs.html"], [tr(t)]],
    body: `${band(tr`Government jobs: ${tr(t)}`, tr`${count(js.length, "recruitment has", "recruitments have")} at least one post of this kind. Some also have other posts.`)}<div class="in">${route(js, "../")}<section><h2>${tr("Jobs by kind of work")}</h2><ul class="picks">${workLinks("../")}</ul></section></div>` });
}

// ---------- jobs ----------
await page("jobs.html", {
  title: tr("Open government jobs"), desc: tr`${count(live.length, "government job")} open now or opening soon in India, sorted by last date, with the official notice.`, line: "job", mod: latest, scripts: ["common", "jobs", "board"],
  body: `${band(tr("Jobs"), tr`${openNow.length} open now, ${live.length - openNow.length} opening soon. Closing first.`)}
<div class="in"><form class="filters" id="jobfilters" role="search"><div><label for="jq">${tr("Search")}</label><input id="jq" name="q" type="search" autocomplete="off" placeholder="${tr("Post or organisation")}"></div>
<div><label for="jqual">${tr("Education")}</label><select id="jqual" name="q2">${options(QUALS, "Any education")}</select></div>
<div><label for="jwork">${tr("Kind of work")}</label><select id="jwork" name="work">${options(WORK.filter(([w]) => withWork(w).length), "Any work")}</select></div>
<div><label for="jstate">${tr("State")}</label><select id="jstate" name="state">${options(STATES, "Any state")}</select></div>
<div><label for="jlevel">${tr("Type")}</label><select id="jlevel" name="level">${options([...new Set(live.map((j) => j.level))].sort().map((x) => [x, x]), "Any type")}</select></div></form>
<p class="found" id="jobcount" role="status">${count(live.length, "job")}</p>
<div id="joblist">${route(live)}</div><p id="nojobs" hidden>${tr("No job here matches. Try fewer filters, or search the notices below.")}</p>
${board("job", "More job notices from official websites", "These titles are read automatically and we have not checked their last dates. Open the notice to see if you can still apply.")}</div>`,
});

// ---------- one page per checked job ----------
// Marathi uses the same letters as Hindi, so notices from Maharashtra keep their English line.
const isHindi = (t) => /[\u0900-\u097f]/.test(t) && !/[ळ]|आहे|उमेदवार/.test(t);
const quote = (j, s) => (s?.t ? `<div class="quote"><q${langAttr(s.t) || (s.en ? ' lang="hi"' : ' lang="en"')}>${esc(s.t)}</q>${s.en && !(HI && isHindi(s.t)) ? `<span>${tr`In English: ${esc(s.en)}`}</span>` : ""}<a href="${esc(s.u || j.notice)}#page=${s.p}" target="_blank" rel="noopener noreferrer">${tr`Official notice, page ${s.p}`}</a></div>` : "");
/** Other open jobs a reader of this page may want: same kind of work first, then the same state and education. */
const alike = (j) => live.filter((o) => o.id !== j.id && o.posts).map((o) => {
  const works = o.work.filter((w) => j.work.includes(w)).length / Math.max(o.work.length, j.work.length, 1), quals = qualsOf(o).some((q) => qualsOf(j).includes(q));
  const far = o.state && o.state !== j.state && o.domicile?.mode === "required"; // closed to people from other states
  return [o, far || !quals ? 0 : (o.main && o.main === j.main ? 2 : 0) + works + (o.state && o.state === j.state ? 1.5 : 0) + (o.level === j.level ? 0.3 : 0)];
}).filter(([, s]) => s >= 1.5).sort((a, b) => b[1] - a[1] || a[0].closes.localeCompare(b[0].closes)).slice(0, 4).map(([o]) => o);
for (const j of jobs) {
  const more = alike(j);
  const same = (k) => j.posts.every((p) => !p[k]) && j[k];
  const relax = j.relax || j.posts.find((p) => p.relax)?.relax, needs = [...new Set([...(j.needs || []), ...j.posts.flatMap((p) => p.needs || [])])], checks = [...new Set([...(j.checks || []), ...j.posts.flatMap((p) => p.checks || [])])];
  const seats = j.posts.some((p) => p.seats), closed = statusOn(j, today) === "closed";
  const posting = jobPosting(j, today, kinds[j.id]);
  const save = JSON.stringify({ id: j.id, t: j.title, o: j.org, c: j.closes, u: `job/${j.id}.html` });
  await page(`job/${j.id}.html`, {
    title: `${j.title}, ${j.org}: ${j.vacancies ? count(j.vacancies, "vacancy", "vacancies") + ", " : ""}${tr`last date ${niceDate(j.closes)}`}`, line: "job", here: "jobs.html", scripts: ["common", "job"], mod: j.checkedOn, trail: [[tr("Jobs"), "jobs.html"], [j.title]], data: posting ? [posting] : [],
    desc: tr`${j.org}: ${j.title}. Last date ${niceDate(j.closes)}. Age, education and seats, each with the line from the official notice.`,
    body: `${band(esc(j.title), esc(j.org))}<div class="in jobpage" data-id="${j.id}">
<div class="act"><p class="when big" data-closes-note="${j.closes}"><strong>${tr`Last date ${niceDate(j.closes)}`}${j.closesTime ? `, ${esc(j.closesTime)}` : ""}</strong><span data-left="${j.closes}"${j.opens ? ` data-from="${j.opens}"` : ""}>${closed ? tr("Closed") : ""}</span></p>
<p class="buttons"><a class="go" href="${esc(j.apply)}" target="_blank" rel="noopener noreferrer">${tr("Official website")}</a><a class="second" href="${esc(j.notice)}" target="_blank" rel="noopener noreferrer">${tr(isPage(j.notice) ? "Read the notice" : "Read the notice (PDF)")}</a><button type="button" class="save" data-save="${esc(save)}" aria-pressed="false">${tr("Save")}</button><button type="button" class="share">${tr("Share")}</button></p></div>
${[j.apply, j.notice].some((u) => u.startsWith("http:")) ? `<p class="warn">${tr("This official website has no secure (https) address. Do not enter personal details or pay on it.")}</p>` : ""}${j.dateDoubt ? `<p class="warn">${tr`Please confirm: ${esc(j.dateDoubt)}`}</p>` : ""}${j.closesNote ? `<p>${esc(j.closesNote)}</p>` : ""}${j.opensNote ? `<p>${esc(j.opensNote)}</p>` : ""}
<section id="fit" aria-live="polite"><h2>${tr("Can I apply?")}</h2><p>${tr("Answer a few questions once, and this page will tell you.")}</p><p><a class="go" href="../check.html">${tr("Check my jobs")}</a></p></section>
<section><h2>${tr("Main facts")}</h2><dl class="facts">
${j.vacancies ? `<div><dt>${tr("Vacancies")}</dt><dd>${j.vacancies.toLocaleString("en-IN")}</dd></div>` : ""}<div><dt>${tr("Kind of job")}</dt><dd>${esc(j.kind)}</dd></div>
${j.posted ? `<div><dt>${tr("Notice published")}</dt><dd>${niceDate(j.posted)}</dd></div>\n` : ""}${j.opens ? `<div><dt>${tr("Form opens")}</dt><dd>${niceDate(j.opens)}</dd></div>` : ""}<div><dt>${tr("Form closes")}</dt><dd>${niceDate(j.closes)}${quote(j, j.src.dates)}</dd></div>
${same("age") ? `<div><dt>${tr("Age")}</dt><dd>${esc(ageText(j.age))}${quote(j, j.src.age)}</dd></div>` : ""}
<div><dt>${tr("Extra years")}</dt><dd><ul>${relaxText(relax, j.age || j.posts[0].age).map((t) => `<li>${esc(t)}</li>`).join("")}</ul>${quote(j, j.src.relax)}</dd></div>
${same("edu") ? `<div><dt>${tr("Education")}</dt><dd>${esc(j.edu.text)}${quote(j, j.src.edu)}</dd></div>` : ""}
${j.domicile ? `<div><dt>${tr("State")}</dt><dd>${esc(j.domicile.text)}${quote(j, j.src.domicile)}</dd></div>` : ""}
${j.language ? `<div><dt>${tr("Language")}</dt><dd>${esc(j.language.text)}</dd></div>` : ""}</dl></section>
<section><h2>${j.posts.length > 1 ? tr`${j.posts.length} posts in this notice` : tr("Post")}</h2><ul class="posts">${j.posts.map((p) => `<li><h3>${esc(p.name)}</h3><dl>${p.vacancies ? `<div><dt>${tr("Vacancies")}</dt><dd>${p.vacancies.toLocaleString("en-IN")}</dd></div>` : ""}${same("edu") ? "" : `<div><dt>${tr("Education")}</dt><dd>${esc((p.edu || j.edu).text)}</dd></div>`}${same("age") ? "" : `<div><dt>${tr("Age")}</dt><dd>${esc(ageText(p.age || j.age))}</dd></div>`}${seats && p.seats ? `<div><dt>${tr("Seats")}</dt><dd>${esc(seatText(p.seats))}</dd></div>` : ""}${p.gender ? `<div><dt>${tr("Who")}</dt><dd>${p.gender[0] === "F" ? tr("Women only") : tr("Men only")}</dd></div>` : ""}${p.pwbdOnly || j.pwbdOnly ? `<div><dt>${tr("Who")}</dt><dd>${tr("People with disabilities only")}</dd></div>` : ""}</dl></li>`).join("")}</ul></section>
${needs.length || checks.length ? `<section><h2>${tr("Check before you apply")}</h2><ul class="ticks">${[...needs, ...checks].map((t) => `<li>${esc(t)}</li>`).join("")}</ul></section>` : ""}
${j.notes?.length ? `<section><h2>${tr("Also in the notice")}</h2><ul class="ticks">${j.notes.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></section>` : ""}
${j.extraNotice ? `<p><a href="${esc(j.extraNotice)}" target="_blank" rel="noopener noreferrer">${tr("Another official notice for this job (PDF)")}</a></p>` : ""}
<p class="muted">${tr`Checked against the official notice on ${niceDate(j.checkedOn)}.`}</p>
${more.length ? `<section class="more-jobs"><h2>${tr("More jobs like this")}</h2><ul class="jobs">${more.map((o) => jobItem(o, "../")).join("")}</ul></section>` : ""}</div>`,
  });
}

// ---------- notice sections ----------
const boards = [
  ["admit", "Admit cards", "Hall tickets, call letters and exam city notices for jobs, entrance exams, boards and universities."],
  ["result", "Results", "Results, merit lists, cut-off marks and selection lists for jobs, entrance exams, boards and universities."],
  ["key", "Answer keys", "Answer keys, response sheets and objection notices. Use the <a href=\"tools.html#score\">score calculator</a> to estimate your marks."],
  ["admission", "Admissions", "University admissions, entrance exams and counselling."],
];
for (const [k, h, p] of boards) await page(SECTIONS[k].page, { title: tr`${tr(h)}: latest official notices`, desc: `${tr(p).replace(/<[^>]+>/g, "")} ${tr("Linked to the official website.")}`, line: SECTIONS[k].line, mod: collectedOn, scripts: ["common", "board"], body: `${band(tr(h), tr(p))}<div class="in">${board(k, "Latest")}</div>` });

const linkList = (g) => `<section><h2>${esc(tr(g.title))}</h2><ul class="links">${g.links.map(([t, u, d]) => `<li><a href="${esc(safeUrl(u))}" target="_blank" rel="noopener noreferrer">${esc(tr(t))}</a>${d ? `<p>${esc(tr(d))}</p>` : ""}</li>`).join("")}</ul></section>`;
await page("syllabus.html", { title: tr("Syllabus and previous question papers"), desc: tr("Official syllabus and previous question papers for government exams in India."), line: "syllabus", scripts: ["common", "board"], body: `${band(tr("Syllabus and papers"), tr("Free, from the bodies that set the exams."))}<div class="in">${links.filter((g) => g.page === "syllabus").map(linkList).join("")}${board("syllabus", "Latest notices")}</div>` });

// ---------- exam calendar ----------
const months = new Map();
for (const e of exams) { const m = e.start.slice(0, 7); months.set(m, [...(months.get(m) || []), e]); }
const examItem = (e) => {
  const id = `${(examsIn.find((x) => x.start === e.start && tr(x.title) === e.title) || e).title}-${e.start}`.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return `<li class="examitem" data-ends="${e.end || e.start}"><h3>${esc(e.title)}</h3><p class="org">${esc(e.org)}</p><p class="when"><strong>${e.end ? tr`${niceDate(e.start)} to ${niceDate(e.end)}` : niceDate(e.start)}</strong>${e.tentative ? `<span>${tr("Tentative")}</span>` : ""}</p>${e.note ? `<p>${esc(e.note)}</p>` : ""}${e.to ? `<p class="apply" data-from="${e.from}" data-to="${e.to}">${tr`Form: ${niceDate(e.from)} to ${niceDate(e.to)}`}</p>` : ""}<p class="linkrow"><a href="${esc(e.notice)}" target="_blank" rel="noopener noreferrer">${tr("Official calendar")}</a><button type="button" class="ics" data-ics="${esc(JSON.stringify({ id, date: e.start, title: e.title, note: e.notice }))}">${tr("Add to my calendar")}</button></p></li>`;
};
await page("exam-dates.html", { title: tr("Exam dates 2027: UPSC, JEE, GATE, CUET and more"), desc: tr("The 2027 exam calendar from UPSC, NTA and GATE, plus the latest time tables from commissions, boards and universities."), line: "exam", scripts: ["common", "board"],
  body: `${band(tr("Exam dates"), tr("Taken from the official calendars. Dates can change, so check again before you travel."))}<div class="in"><section><h2>${tr("2027 calendar")}</h2><ol class="route">${[...months].map(([m, es]) => `<li class="stop month"><h3 class="monthname">${niceDate(`${m}-01`).slice(2)}</h3><ul class="examlist">${es.map(examItem).join("")}</ul></li>`).join("")}</ol><p class="muted">${tr("NEET (UG) and CUET (UG) 2027 are not in the official calendar yet, so no date is shown for them.")}</p></section>${board("exam", "Time tables and exam notices")}</div>` });

// ---------- tools, saved, check, search, links, about ----------
const part = async (p) => inPage(await readFile(at(`pages/${p}.html`), "utf8"), tr);
await page("check.html", { title: tr("Which government jobs can I apply for?"), desc: tr("Answer a few questions and see every checked government job that fits your age, education, category and state. Your answers stay on your phone."), scripts: ["common", "check"], body: await part("check"), line: "job" });
await page("tools.html", { title: tr("Tools: age calculator, photo resizer, typing test, score calculator"), desc: tr("Free tools for government job forms. Everything runs on your own device and nothing is uploaded."), scripts: ["common", "tools"], body: await part("tools"), line: "tool" });
await page("saved.html", { title: tr("My jobs"), desc: tr("New jobs that fit you, jobs you saved, and your CV and papers, kept on your own device."), scripts: ["common", "saved"], body: await part("saved"), line: "tool" });
await page("search.html", { title: tr("Search"), desc: tr("Search jobs, results, admit cards, answer keys and exam dates."), scripts: ["common", "find"], body: await part("search") });
const dir = GROUPS.map(([g, t]) => [t, sources.filter((s) => s.group === g && !local(s))]).filter(([, l]) => l.length);
await page("official.html", { title: tr("Official websites for government jobs, exams and scholarships"), desc: tr("A directory of official websites for government jobs, exams, results, scholarships and certificates in India."), body: `${band(tr("Official websites"), tr("Use these addresses. Many fake sites copy their names."))}<div class="in">${links.filter((g) => g.page === "official").map(linkList).join("")}${dir.map(([t, l]) => `<section><h2>${esc(tr(t))}</h2><ul class="links">${l.map((s) => `<li><a href="${esc(origin(s.url))}" target="_blank" rel="noopener noreferrer">${esc(s.name)}</a></li>`).join("")}</ul></section>`).join("")}<p>${tr("Websites of district courts and district offices are on the page of each state.")} <a href="states.html">${tr("Jobs by state")}</a></p></div>` });
const good = Object.values(status).filter((s) => !s.error).length, bad = sources.filter((s) => status[s.id]?.error && !local(s)), badLocal = sources.filter((s) => status[s.id]?.error && local(s)).length;
await page("about.html", { title: tr("How this site works"), desc: tr("Where the notices come from, what has been checked, and what has not."), body: `${band(tr("How this site works"))}<div class="in prose">
<h2>${tr("Where notices come from")}</h2><p>${tr`A program reads ${sources.length} official websites and lists their notices about jobs, results, admit cards, answer keys, exams and admissions. On ${niceDate(collectedOn)} it could read ${good} of them. Titles are copied as the official website writes them, and each one links there. Sorting is automatic, so a notice can sometimes land in the wrong section.`}</p>
<h2>${tr("What “checked” means")}</h2><p>${tr`For ${jobs.length} recruitments, we read the notice and wrote down its age, education, category and state rules, with the page and line for each. The “Can I apply?” check uses only these. Where a notice is unclear, the answer is “please confirm”, never a guess.`}</p>
<h2>${tr("What is not checked")}</h2><p>${tr`${count(listed.length, "more job")} marked “Rules not checked yet” have a confirmed last date but no eligibility check. Other notices are listed by title only.`}</p>
<h2>${tr("Your privacy")}</h2><p>${tr("There is no login. Your answers, saved jobs, CV and papers stay on your own device. Nothing is sent to us.")} ${tr("There are no ads and no trackers. The company that hosts this site, Vercel, sees basic visit details such as your IP address, as every web host does.")}</p>
${bad.length ? `<h2>${tr("Websites we could not read")}</h2><p>${tr("Visit these yourself for now:")}</p><ul class="links">${bad.map((s) => `<li><a href="${esc(origin(s.url))}" target="_blank" rel="noopener noreferrer">${esc(s.name)}</a></li>`).join("")}</ul>` : ""}${badLocal ? `<p>${tr`${badLocal} websites of district courts and offices also did not answer.`}</p>` : ""}</div>` });

// The host shows the English one for any wrong address, however deep, so its links start at the top of the site.
await page("404.html", { title: tr("Page not found"), desc: tr("This page does not exist or has moved."), noindex: true, ...(HI ? {} : { root: "/" }), body: `${band(tr("Page not found"), tr("This page does not exist or has moved."), HI ? "" : `<p lang="hi">यह पेज मौजूद नहीं है या इसका पता बदल गया है।</p>`)}<div class="in prose"><ul class="links">${[["index.html", "Home"], ["jobs.html", "Open jobs"], ["check.html", "Can I apply?"], ["search.html", "Search"]].map(([p, t]) => `<li><a href="${HI ? "" : "/"}${p}">${tr(t)}</a></li>`).join("")}</ul></div>` });

// ---------- job data in this language ----------
await Promise.all([
  // Lets a phone keep the site on its home screen, which Chrome needs before it allows alerts.
  put(`${DIR}app.webmanifest`, { name: SITE_NAME, short_name: SITE_NAME, lang: HI ? "hi" : "en-IN", start_url: "saved.html", scope: HI ? "../" : "./", display: "standalone", background_color: "#ffffff", theme_color: "#ffcf0d", icons: [192, 512].map((n) => ({ src: `${HI ? "../" : ""}icon-${n}.png`, sizes: `${n}x${n}`, type: "image/png", purpose: "any" })) }),
  put(`${DIR}data/jobs.json`, { jobs, checkedOn }),
  put(`${DIR}data/list.json`, { jobs: live.map((j) => ({ id: j.id, title: j.title, org: j.org, en: j.en, closes: j.closes, opens: j.opens, vacancies: j.vacancies, level: j.level, state: j.state, notice: j.notice, note: j.posts ? undefined : j.note, q: qualsOf(j), work: j.work, ...(j.posts ? { posts: j.posts.map((p) => p.name) } : {}) })), exams }),
]);
console.log(`${HI ? "Hindi" : "English"}: ${pages.length - first} pages, ${live.length} jobs.`);
}
setTable(null);

// ---------- data and files the browser loads ----------
await Promise.all([
  // Only the texts that scripts show. The rest is already in the Hindi pages.
  put("data/hi.json", Object.fromEntries((await textsIn()).filter((k) => Object.hasOwn(hindi, k)).map((k) => [k, hindi[k]]))),
  put("data/sites.json", Object.fromEntries(sources.map((s) => [s.id, { name: s.name, group: s.group, url: origin(s.url), ...(s.state ? { state: s.state } : {}) }]))),
  ...Object.entries(byKind).map(([k, l]) => put(`data/n-${k}.json`, l)),
  ...["i18n", "engine", "options", "site", "render", "search", "tools-core", "common", "jobs", "board", "job", "check", "tools", "saved", "find", "db", "alerts-core", "watch"].map((f) => cp(at(`src/${f}.js`), at(`dist/src/${f}.js`))),
  cp(at("src/style.css"), at("dist/src/style.css")), cp(at("src/icon.svg"), at("dist/icon.svg")), cp(at("src/preview.png"), at("dist/preview.png")), ...[192, 512].map((n) => cp(at(`src/icon-${n}.png`), at(`dist/icon-${n}.png`))),
  writeFile(at("dist/sw.js"), await background()),
  ...(GOOGLE_FILE ? [writeFile(at(`dist/${GOOGLE_FILE}`), `google-site-verification: ${GOOGLE_FILE}`)] : []),
  writeFile(at("dist/robots.txt"), `User-agent: *\nAllow: /\n${SITE_URL ? `Sitemap: ${SITE_URL}/sitemap.xml\n` : ""}`),
  ...(SITE_URL ? [writeFile(at("dist/sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((p) => `<url><loc>${esc(`${SITE_URL}/${p.replace(/index\.html$/, "")}`)}</loc>${changed[p] ? `<lastmod>${changed[p]}</lastmod>` : ""}</url>`).join("\n")}\n</urlset>\n`)] : []),
]);
console.log(`Built ${pages.length} pages with ${notices.length} notices and ${examsIn.length} exams.`);
if (missing.size) console.warn(`No Hindi yet for ${missing.size} texts, so they show in English. Add them to data/hi.json:\n${[...missing].slice(0, 20).join("\n")}`);

// The built website, the search and the tools.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import { dirname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import "../scripts/build.mjs";
import { buildProfile, isValidDate, matchAll } from "../src/engine.js";
import { isPage, jobItem, noticeItem, otherHost, relaxText } from "../src/render.js";
import { filterNotices, parseQuery, score, searchList } from "../src/search.js";
import { STATES } from "../src/options.js";
import { missing, setTable } from "../src/i18n.js";
import { textsIn } from "../scripts/texts.mjs";
import { GOOGLE_FILE } from "../src/site.js";
import { ageBetween, bestQuality, calendarFile, examScore, fromCgpa, percent, typingResult } from "../src/tools-core.js";

const root = fileURLToPath(new URL("..", import.meta.url)), dist = join(root, "dist");
const read = async (p) => JSON.parse(await readFile(join(root, p), "utf8"));
const files = (await readdir(dist, { recursive: true })).filter((f) => f.endsWith(".html") && f !== GOOGLE_FILE);
const pages = await Promise.all(files.map(async (f) => [f, await readFile(join(dist, f), "utf8")]));

test("every link between pages leads to a page and a section that exist", () => {
  assert.ok(pages.length > 100);
  const html = Object.fromEntries(pages);
  for (const [f, s] of pages) for (const m of s.matchAll(/(?:href|src|action)="([^"]*)"/g)) {
    if (/^(https?:|data:)/.test(m[1])) continue;
    const [path, hash] = m[1].replace(/&amp;/g, "&").split("#"), clean = path.split("?")[0];
    const to = clean ? normalize(join(dirname(f), clean)) : f;
    assert.ok(existsSync(join(dist, to)), `${f} links to ${m[1]}`);
    if (hash) assert.ok(html[to].includes(`id="${hash}"`), `${f} links to missing #${hash}`);
  }
});
test("every page has one heading, its own title, a description and the not-government note", () => {
  const titles = new Map();
  for (const [f, s] of pages) {
    assert.equal(s.match(/<h1[ >]/g)?.length, 1, f); assert.match(s, /Not a government website|यह सरकारी वेबसाइट नहीं है/, f); assert.match(s, /name="description" content="[^"]{20,}/, f);
    const t = /<title>([^<]*)/.exec(s)[1]; assert.ok(!titles.has(t), `${f} and ${titles.get(t)} share a title`); titles.set(t, f);
    assert.ok(!/\bundefined\b|\[object |\bNaN\b|"javascript:|<script(?! type="module" src=| type="application\/ld\+json">)/.test(s), f);
    const ids = [...s.matchAll(/ id="([^"]*)"/g)].map((m) => m[1]); assert.equal(new Set(ids).size, ids.length, `${f} repeats an id`);
  }
});
test("the lists of unchecked jobs, exams, websites and links are well formed", async () => {
  const [{ listed }, { exams }, sources, { groups }, { notices }, { jobs }] = await Promise.all(["data/listed.json", "data/exams.json", "data/sources.json", "data/links.json", "data/notices.json", "data/jobs.json"].map(read));
  const states = new Set(STATES.map(([k]) => k));
  for (const j of listed) { assert.ok(j.id && j.title && j.org && isValidDate(j.closes) && (!j.opens || (isValidDate(j.opens) && j.opens <= j.closes)), j.id); assert.match(j.notice, /^https:\/\//); assert.ok(!j.state || states.has(j.state)); }
  const all = [...jobs, ...listed].map((j) => j.id); assert.equal(new Set(all).size, all.length);
  for (const e of exams) { assert.ok(isValidDate(e.start) && (!e.end || e.end >= e.start) && !e.from === !e.to, e.title); assert.match(e.notice, /^https:\/\//); }
  for (const s of sources) assert.ok(!s.state || states.has(s.state), s.id);
  for (const g of groups) for (const [t, u] of g.links) assert.ok(t && u.startsWith("https://"), t);
  const ids = new Set(sources.map((s) => s.id)); for (const n of notices) assert.ok(ids.has(n.s) && /^https?:\/\//.test(n.u) && n.t.length > 9, n.t);
});
test("text from other websites can never become code on the page", () => {
  const bad = '"><img src=x onerror=alert(1)>';
  const a = noticeItem({ t: bad, u: "javascript:alert(1)", s: "x", k: "job" }, { name: bad, url: "https://x.gov.in" });
  assert.doesNotMatch(a, /<img|javascript:/);
  assert.doesNotMatch(jobItem({ id: "a", title: bad, org: bad, closes: "2027-01-01", level: "State", notice: "https://x.gov.in", q: ["10"] }), /<img/);
});
test("links that leave the official website say where they go", () => {
  assert.equal(otherHost("https://forms.gle/abc", "https://kpsc.kar.nic.in"), "forms.gle");
  assert.equal(otherHost("https://results.cisce.org/", "https://cisce.org/"), ""); assert.equal(otherHost("https://ssc.gov.in/a", "https://x.in"), "");
});
test("search understands other words for the same thing", () => {
  const l = [{ t: "Download Hall Ticket for Police Constable", d: "2026-12-01" }, { t: "Tender notice" }, { t: "Admit Card: Clerk", d: "2026-12-20" }], by = (n) => n.t;
  assert.equal(searchList(l, "admit card", by).length, 2); assert.equal(searchList(l, "admit card", by)[0].t, "Admit Card: Clerk");
  assert.equal(searchList(l, "constable admit card", by).length, 1); assert.equal(searchList(l, "zzz", by).length, 0); assert.equal(searchList(l, "  ", by).length, 3);
  assert.ok(score("कनिष्ठ सहायक भर्ती 2026", parseQuery("भर्ती")) > 0);
  assert.equal(filterNotices([{ s: "a" }, { s: "b" }], { a: { state: "BR" }, b: { state: "UP" } }, { state: "BR" }).length, 1);
});
test("the calculators", async () => {
  assert.deepEqual(ageBetween("2000-02-29", "2027-01-01"), { years: 26, months: 10, days: 3 }); assert.equal(ageBetween("2027-01-01", "2026-01-01"), null);
  assert.equal(examScore({ right: 70, wrong: 20, mark: 1, cut: 0.25 }), 65); assert.equal(examScore({ right: NaN, wrong: 0, mark: 1, cut: 0 }), null);
  assert.equal(percent(431, 500), 86.2); assert.equal(percent(501, 500), null); assert.equal(fromCgpa(8.4, 9.5), 79.8);
  assert.deepEqual(typingResult("the cat sat on", "the cta sat", 60), { words: 3, wrong: 1, gross: 2, net: 1, accuracy: 67 });
  assert.ok(Math.abs((await bestQuality((q) => q * 100000, 50000)) - 0.5) < 0.01); assert.equal(await bestQuality(() => 9e9, 10), null); assert.equal(await bestQuality(() => 1, 10), 0.95);
});
test("the calendar file is valid: long lines are folded and commas escaped", () => {
  const f = calendarFile([{ id: "a", date: "2027-01-05", title: "Last date: Clerk, Grade II ".repeat(6), note: "परीक्षा ".repeat(20) }], "20261229T000000Z");
  assert.match(f, /DTSTART;VALUE=DATE:20270105\r\n/); assert.match(f, /Clerk\\, Grade/);
  for (const l of f.split("\r\n")) assert.ok(new TextEncoder().encode(l).length <= 75, l);
});
test("age rules in words", () => {
  assert.deepEqual(relaxText({ SC: 5, ST: 5, OBC: 3 }), ["OBC: 3 more years", "SC, ST: 5 more years"]);
});

// ---------- Hindi ----------
const hindi = await read("data/hi.json");
/** Runs f with the Hindi table on, then switches it off again. */
const inHindi = (f) => { setTable(hindi); try { return f(); } finally { setTable(null); } };
test("every text on the site has Hindi, with the same blanks to fill in", async () => {
  assert.deepEqual([...missing], [], "the build met texts without Hindi");
  assert.deepEqual((await textsIn()).filter((k) => !Object.hasOwn(hindi, k)), []);
  const blanks = (s) => (s.match(/\{\d+\}/g) || []).sort().join(), tags = (s) => (s.match(/<[^>]+>/g) || []).sort().join();
  for (const [k, v] of Object.entries(hindi)) {
    assert.ok(v.trim(), k); assert.equal(blanks(v), blanks(k), k); assert.equal(tags(v), tags(k), k);
    assert.equal(/^\s/.test(v) || !/^\s/.test(k), true, `needs a space before: ${k}`); assert.equal(/\s$/.test(v) || !/\s$/.test(k), true, `needs a space after: ${k}`);
  }
});
test("Hindi keeps the numbers of the English text: ages, marks, dates and fees", () => {
  const digits = (s) => (s.replace(/\{\d+\}/g, " ").replace(/प्रथम श्रेणी|First class/gi, "1").replace(/द्वितीय श्रेणी|Second[ -]Class/gi, "2").match(/\d+/g) || []).sort().join();
  const same = new Set(["38, plus a one-time extra year"]); // "one" is a digit in the Hindi
  for (const [k, v] of Object.entries(hindi)) if (!same.has(k)) assert.equal(digits(v), digits(k), `${k} => ${v}`);
});
test("each page exists in both languages and links to the other one", () => {
  const html = Object.fromEntries(pages), en = files.filter((f) => !f.startsWith("hi/"));
  assert.equal(files.length, en.length * 2);
  for (const f of en) {
    const [a, b] = [html[f], html[`hi/${f}`]].map((s) => /<a class="lang" href="([^"]*)"/.exec(s)[1]);
    assert.equal(normalize(join(dirname(f), a)), `hi/${f}`); assert.equal(normalize(join(dirname(`hi/${f}`), b)), f);
    assert.match(html[f], /<html lang="en-IN">/); assert.match(html[`hi/${f}`], /<html lang="hi">/);
  }
});
test("the check gives the same answers in both languages", async () => {
  const [a, b] = await Promise.all(["dist/data/jobs.json", "dist/hi/data/jobs.json"].map(read));
  const studies = [{ level: "10" }, { level: "iti", stream: "none", iti: "fitter" }, { level: "diploma", stream: "pcm", diploma: "civil" }, { level: "degree", stream: "pcm", degree: "ba" }, { level: "pg", stream: "arts", degree: "ba", pg: "ma" }];
  const short = (list) => list.map((r) => [r.job.id, r.verdict, r.near, ...r.posts.map((p) => [p.post.id, p.verdict, p.checks.length, ...p.reasons.map((x) => x.rule + x.state)])]);
  const both = (p, jobs) => Object.values(matchAll(p, jobs, a.checkedOn)).map(short);
  for (const dob of ["1983-05-10", "1994-01-01", "2000-07-15", "2007-03-02"]) for (const category of ["UR", "OBC", "SC"]) for (const state of ["UP", "MH", "JK"]) for (const [i, study] of studies.entries()) {
    const p = buildProfile({ dob, category, state, ...study, gender: i % 2 ? "F" : "M", pwbd: i === 3, esm: i === 1 });
    assert.deepEqual(inHindi(() => both(p, b.jobs)), both(p, a.jobs), JSON.stringify(p));
  }
});
test("search works with Hindi words on official English titles", () => {
  const l = ["Admit Card: Police Constable", "Result of Junior Engineer (Civil)", "Railway Apprentice Recruitment", "Answer Key: Clerk"], by = (x) => x;
  for (const [q, i] of [["पुलिस एडमिट कार्ड", 0], ["जूनियर इंजीनियर रिजल्ट", 1], ["रेलवे अप्रेंटिस भर्ती", 2], ["क्लर्क उत्तर कुंजी", 3]]) assert.deepEqual(searchList(l, q, by), [l[i]], q);
});
test("the notice button says PDF only when the notice is not a web page", () => {
  for (const u of ["https://a.in/x/details.html", "https://a.in/index.php?mact=News", "https://a.in/advertisements"]) assert.ok(isPage(u), u);
  for (const u of ["https://a.in/n.pdf", "https://a.in/files/18711", "https://a.in/View?id=2"]) assert.ok(!isPage(u), u);
});
test("the live site is ready for search engines, link previews and wrong addresses", async () => {
  const html = Object.fromEntries(pages), map = await readFile(join(dist, "sitemap.xml"), "utf8"), { headers } = await read("vercel.json");
  for (const [f, s] of pages) {
    assert.match(s, /property="og:image" content="https:\/\/[^"]+\/preview\.png"/, f);
    assert.equal(/name="robots" content="noindex"/.test(s), f.endsWith("404.html"), f);
    assert.equal(/rel="canonical"/.test(s), !f.endsWith("404.html"), f);
  }
  assert.ok(existsSync(join(dist, "preview.png")));
  assert.equal((map.match(/<loc>/g) || []).length, files.length - 2); assert.ok(!map.includes("404"));
  // The not-found page can be shown at any depth, so none of its own links may be relative.
  for (const m of html["404.html"].matchAll(/(?:href|src)="([^"]*)"/g)) assert.match(m[1], /^(\/|https:|#)/, m[1]);
  const csp = headers[0].headers.find((h) => h.key === "Content-Security-Policy").value;
  assert.ok(csp.startsWith(/http-equiv="Content-Security-Policy" content="([^"]*)"/.exec(html["index.html"])[1]), "the header and the page must agree");
});
test("structured data is valid, matches the page and has no invented dates; lastmod is never in the future", async () => {
  const { jobs, checkedOn } = await read("data/jobs.json"), { collectedAt } = await read("data/notices.json"), byId = Object.fromEntries(jobs.map((j) => [j.id, j]));
  const map = await readFile(join(dist, "sitemap.xml"), "utf8"), locs = new Set([...map.matchAll(/<loc>([^<]*)/g)].map((m) => m[1]));
  const visible = (s) => s.replace(/<script[\s\S]*?<\/script>/g, "");
  for (const [f, s] of pages) for (const m of s.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)) {
    const x = JSON.parse(m[1]); assert.equal(x["@context"], "https://schema.org", f);
    if (x["@type"] === "BreadcrumbList") for (const c of x.itemListElement) assert.ok(c.name && locs.has(c.item), `${f}: ${c.item}`);
    if (x["@type"] === "JobPosting") {
      const j = byId[/job\/(.*)\.html/.exec(f)[1]];
      assert.ok(j.posted && j.posts.length === 1 && !j.dateDoubt, f); assert.equal(x.datePosted, j.posted); assert.ok(x.validThrough.startsWith(j.closes));
      assert.ok(visible(s).includes(/^<p>(.*?),/.exec(x.description)[1]), `${f} must show what the data says`); assert.match(visible(s), /Notice published|सूचना जारी हुई/);
    }
  }
  const newest = [checkedOn, new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(collectedAt))].sort().pop();
  for (const [, d] of map.matchAll(/<lastmod>([^<]*)/g)) assert.ok(isValidDate(d) && d <= newest, d);
});
test("the home page carries Google's ownership code, and only the home page", () => {
  const having = pages.filter(([, h]) => h.includes('name="google-site-verification"'));
  assert.deepEqual(having.map(([f]) => f), ["index.html"]);
  assert.match(having[0][1].split("</head>")[0], /<meta name="google-site-verification" content="[\w-]{43}">/);
});
test("Google's ownership file is in place and stays out of the sitemap", async () => {
  assert.match(GOOGLE_FILE, /^google[0-9a-f]+\.html$/);
  assert.equal(await readFile(join(dist, GOOGLE_FILE), "utf8"), `google-site-verification: ${GOOGLE_FILE}`);
  assert.ok(!(await readFile(join(dist, "sitemap.xml"), "utf8")).includes(GOOGLE_FILE));
});

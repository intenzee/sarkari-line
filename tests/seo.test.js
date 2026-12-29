// What search engines read, and the check that stops a bad daily update.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { crumbs, jobPosting, lastMoment, ldTag } from "../scripts/schema.mjs";
import { problems } from "../scripts/compare.mjs";
import { validateJobs } from "../src/validate.js";

const { jobs } = JSON.parse(await readFile(new URL("../data/jobs.json", import.meta.url), "utf8"));
const job = { id: "a", title: "Clerk", org: "Office", kind: "Contract", state: "PB", posted: "2026-12-20", closes: "2027-01-05", closesTime: "5:30 pm", vacancies: 2, relax: { none: true }, age: { min: 18, max: 30, on: "2026-12-01" }, edu: { text: "12th pass" }, posts: [{ id: "c", name: "Clerk" }] };

test("a job is described to Google only when the page has one job and a real posting date", () => {
  const p = jobPosting(job, "2026-12-29");
  assert.equal(p.datePosted, "2026-12-20"); assert.equal(p.validThrough, "2027-01-05T17:30:00+05:30"); assert.equal(p.jobLocation.address.addressCountry, "IN"); assert.match(p.description, /12th pass/);
  assert.equal(jobPosting({ ...job, posted: undefined }, "2026-12-29"), null, "no posting date");
  assert.equal(jobPosting({ ...job, posts: [...job.posts, { id: "d", name: "Peon" }] }, "2026-12-29"), null, "two jobs");
  assert.equal(jobPosting({ ...job, dateDoubt: "The year looks wrong." }, "2026-12-29"), null, "unsure last date");
  assert.equal(jobPosting(job, "2027-01-06"), null, "closed");
  for (const k of ["Voluntary work (paid per day of work)", "Panel of lawyers (3 years)"]) assert.equal(jobPosting(job, "2026-12-29", k), null, k);
});
test("last dates carry Indian time", () => {
  assert.equal(lastMoment("2027-01-05", "12:15 am"), "2027-01-05T00:15:00+05:30"); assert.equal(lastMoment("2027-01-05", "12:00 pm"), "2027-01-05T12:00:00+05:30");
  for (const t of ["", undefined, "midnight"]) assert.equal(lastMoment("2027-01-05", t), "2027-01-05T23:59:59+05:30");
});
test("text in the search data cannot end its tag", () => {
  const s = ldTag({ name: "</script><img src=x>" }); assert.equal(s.match(/<\/script>/g).length, 1); assert.doesNotMatch(s, /<img/);
  assert.equal(JSON.parse(/>(.*)<\/script>$/.exec(s)[1]).name, "</script><img src=x>");
});
test("posting dates in the data are real dates, not after the day we read the notice", () => {
  assert.ok(jobs.some((j) => j.posted));
  const one = jobs.find((j) => j.posted);
  for (const posted of ["2026-02-30", "2099-01-01", "soon"]) assert.ok(validateJobs({ jobs: [{ ...one, posted }] }).some((e) => e.includes("posting date")), posted);
});
test("a daily update is refused when websites stop answering or notices vanish", () => {
  const file = (sites, bad, n, at) => ({ collectedAt: at, status: Object.fromEntries(Array.from({ length: sites }, (_, i) => [i, i < bad ? { n: 0, error: "x" } : { n: 1 }])), notices: Array(n).fill({}) });
  const old = file(100, 1, 200, "2026-12-29T00:00:00Z"), next = "2026-12-30T00:00:00Z";
  assert.deepEqual(problems(old, file(100, 5, 190, next), 100), []);
  assert.ok(problems(old, file(100, 15, 200, next), 100).length, "15 websites silent");
  assert.ok(problems(old, file(100, 1, 150, next), 100).length, "a quarter of the notices gone");
  assert.ok(problems(old, old, 100).length, "nothing collected");
  assert.ok(problems(file(100, 15, 200, "2026-12-29T00:00:00Z"), file(100, 20, 200, next), 100).length, "a slow slide is caught too");
});
test("breadcrumbs are numbered in order", () => {
  assert.deepEqual(crumbs([["Home", "https://a/"], ["Jobs", "https://a/jobs.html"]]).itemListElement.map((x) => [x.position, x.name]), [[1, "Home"], [2, "Jobs"]]);
});

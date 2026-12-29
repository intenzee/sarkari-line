import test from "node:test";
import assert from "node:assert/strict";
import { ageOn, buildProfile, evaluateJob, evaluatePost, matchAll, relaxationFor, shareText, statusOn, yearsBefore } from "../src/engine.js";

const base = { dob: "2000-06-15", category: "UR", gender: "M", state: "MH", pwbd: false, esm: false,
  quals: { class10: true, class12: "pcm", iti: null, diploma: null, degree: "ba", pg: null } };
const P = (o = {}) => ({ ...base, ...o, quals: { ...base.quals, ...o.quals } });
const J = (o = {}) => ({ id: "t", closes: "2027-01-10", opens: "2026-12-01", src: {},
  age: { min: 18, max: 30, on: "2026-12-01" }, relax: { SC: 5, ST: 5, OBC: 3, PwBD: 10, pwbd: "add" },
  edu: { text: "Graduate", anyOf: [{ need: "degree", fields: "any" }] }, posts: [{ id: "p", name: "P" }], ...o });
const verdict = (p, j, today = "2026-12-29") => evaluateJob(p, j, today).verdict;

test("dates: leap years and completed age", () => {
  assert.equal(yearsBefore("2028-02-29", 1), "2027-02-28");
  assert.deepEqual(ageOn("2000-06-15", "2026-06-14"), { years: 25, months: 11, days: 30 });
  assert.deepEqual(ageOn("2000-06-15", "2026-06-15"), { years: 26, months: 0, days: 0 });
  assert.equal(ageOn("2000-02-29", "2018-02-28").years, 17);
  assert.equal(ageOn("2000-02-29", "2018-03-01").years, 18);
});

test("a job is open on its first and last day, and closed the day after", () => {
  const j = J();
  assert.equal(statusOn(j, "2026-11-30"), "upcoming");
  assert.equal(statusOn(j, "2026-12-01"), "open");
  assert.equal(statusOn(j, "2027-01-10"), "open");
  assert.equal(statusOn(j, "2027-01-11"), "closed");
});

test("closed and upcoming jobs are never counted as eligible", () => {
  const m = matchAll(P(), [J({ closes: "2026-12-28" }), J({ id: "u", opens: "2027-01-01" }), J({ id: "o" })], "2026-12-29");
  assert.deepEqual([m.eligible.length, m.closed.length, m.upcoming.length], [1, 1, 1]);
});

test("age is counted on the post's own cut-off date, not today", () => {
  const p = P({ dob: "1996-12-15" }); // 29 on 1 Dec 2026, 30 on 15 Dec 2026
  assert.equal(verdict(p, J()), "eligible");
  assert.equal(verdict(p, J({ age: { max: 30, on: "2027-01-10" } })), "not_eligible");
});

test("two posts in one recruitment can have different cut-off dates", () => {
  const p = P({ dob: "1996-12-15" });
  const j = J({ posts: [{ id: "a", age: { max: 30, on: "2027-01-10" } }, { id: "b", age: { max: 30, on: "2026-12-01" } }] });
  const r = evaluateJob(p, j, "2026-12-29");
  assert.equal(r.verdict, "eligible");
  assert.deepEqual(r.posts.map((x) => [x.post.id, x.verdict]), [["b", "eligible"], ["a", "not_eligible"]]);
});

test("boundary birthdays, minimum age", () => {
  const j = J({ age: { min: 18, on: "2026-12-01" } });
  assert.equal(verdict(P({ dob: "2008-12-01" }), j), "eligible"); // turns 18 that day
  assert.equal(verdict(P({ dob: "2008-12-02" }), j), "not_eligible");
});

test("boundary birthdays, 'not more than N' wording", () => {
  assert.equal(verdict(P({ dob: "1996-12-02" }), J()), "eligible");
  assert.equal(verdict(P({ dob: "1996-12-01" }), J()), "confirm"); // exactly 30: the notice does not settle it
  assert.equal(verdict(P({ dob: "1996-11-30" }), J()), "not_eligible");
});

test("boundary birthdays, 'should not have completed N' wording", () => {
  const j = J({ age: { min: 15, max: 24, on: "2027-01-21", notCompleted: true } });
  assert.equal(verdict(P({ dob: "2003-01-22" }), j), "eligible");
  assert.equal(verdict(P({ dob: "2003-01-21" }), j), "not_eligible"); // completes 24 that day
});

test("born on 29 February", () => {
  const j = J({ age: { min: 18, on: "2026-02-28" } });
  assert.equal(verdict(P({ dob: "2008-02-29" }), j), "not_eligible"); // completes 18 on 1 March
  assert.equal(verdict(P({ dob: "2008-02-29" }), J({ age: { min: 18, on: "2026-03-01" } })), "eligible");
});

test("category relaxations move the limit by the stated years", () => {
  for (const [category, first] of [["UR", "1996-12-02"], ["EWS", "1996-12-02"], ["OBC", "1993-12-02"], ["SC", "1991-12-02"], ["ST", "1991-12-02"]]) {
    assert.equal(verdict(P({ category, dob: first }), J()), "eligible", category);
    assert.equal(verdict(P({ category, dob: yearsBefore(first, 1) }), J()), "not_eligible", category);
  }
});

test("disability relaxation: added, larger-of-two, and unclear", () => {
  const sc = P({ category: "SC", pwbd: true });
  assert.equal(relaxationFor(sc, { SC: 5, PwBD: 10, pwbd: "add" }).years, 15);
  assert.equal(relaxationFor(sc, { SC: 5, PwBD: 10, pwbd: "max" }).years, 10);
  const unclear = J({ relax: { SC: 5, PwBD: 10, pwbd: "unclear" } });
  assert.equal(verdict(P({ category: "SC", pwbd: true, dob: "1987-01-01" }), unclear), "eligible"); // 39, within 30 + 10
  assert.equal(verdict(P({ category: "SC", pwbd: true, dob: "1984-01-01" }), unclear), "confirm"); // 42, needs both
  assert.equal(verdict(P({ category: "SC", pwbd: true, dob: "1980-01-01" }), unclear), "not_eligible");
});

test("an overall age cap limits added relaxations", () => {
  const j = J({ relax: { SC: 5, PwBD: 10, pwbd: "add", women: 5, cap: 40 } });
  const p = (dob) => P({ category: "SC", pwbd: true, gender: "F", dob });
  assert.equal(verdict(p("1987-01-01"), j), "eligible");
  assert.equal(verdict(p("1985-01-01"), j), "not_eligible");
});

test("relaxation limited to one state's residents", () => {
  const j = J({ relax: { SC: 5, stateOnly: "UP" } });
  assert.equal(verdict(P({ category: "SC", state: "UP", dob: "1993-01-01" }), j), "eligible");
  const out = evaluateJob(P({ category: "SC", state: "BR", dob: "1993-01-01" }), j, "2026-12-29");
  assert.equal(out.verdict, "not_eligible");
  assert.match(out.posts[0].misses[0].text, /only for residents of Uttar Pradesh/);
});

test("reasons read cleanly, and say when disability relaxation is for residents only", () => {
  const j = J({ relax: { PwBD: 10, pwbd: "add", stateOnly: "UP" } });
  const { text } = evaluateJob(P({ pwbd: true, state: "BR", dob: "1993-01-01" }), j, "2026-12-29").posts[0].misses[0];
  assert.equal(text, "Too old: the limit is 30. Your age on 1 Dec 2026: 33 years 11 months. Disability relaxation is only for residents of Uttar Pradesh.");
});

test("no relaxation when no seat is reserved for the category", () => {
  const j = (seats) => J({ relax: { SC: 5, reservedOnly: true }, posts: [{ id: "p", seats }] });
  const p = P({ category: "SC", dob: "1993-01-01" });
  assert.equal(verdict(p, j({ UR: 1, SC: 1 })), "eligible");
  assert.equal(verdict(p, j({ UR: 2 })), "not_eligible");
});

test("posts with every seat reserved for other categories", () => {
  const j = J({ posts: [{ id: "p", seats: { SC: 1 } }] });
  assert.equal(verdict(P(), j), "not_eligible");
  assert.equal(verdict(P({ category: "SC" }), j), "eligible");
});

test("ex-servicemen over the limit get 'please confirm', because service length is not asked", () => {
  const j = J({ relax: { esm: { type: "service", plus: 3, cap: 45 } } });
  assert.equal(verdict(P({ dob: "1985-01-01" }), j), "not_eligible");
  assert.equal(verdict(P({ dob: "1985-01-01", esm: true }), j), "confirm");
  assert.equal(verdict(P({ dob: "1980-01-01", esm: true }), j), "not_eligible"); // over the 45 cap
  assert.equal(verdict(P({ dob: "1993-01-01", esm: true }), J({ relax: { esm: { type: "flat", years: 5 } } })), "eligible");
  const home = J({ relax: { stateOnly: "HR", esm: { type: "flat", years: 5, stateOnly: true } } }); // only for ex-servicemen of that state
  assert.equal(verdict(P({ dob: "1993-01-01", esm: true, state: "HR" }), home), "eligible");
  assert.equal(verdict(P({ dob: "1993-01-01", esm: true, state: "MH" }), home), "not_eligible");
  const open = J({ relax: { esm: { type: "nolimit" } } });
  assert.equal(verdict(P({ dob: "1970-01-01", esm: true }), open), "eligible");
  assert.equal(verdict(P({ dob: "1970-01-01" }), open), "not_eligible");
});

test("relaxation 'as per rules' with no figure gives 'please confirm'", () => {
  const j = J({ relax: { unclear: true } });
  assert.equal(verdict(P({ category: "OBC", dob: "1994-01-01" }), j), "confirm");
  assert.equal(verdict(P({ category: "UR", dob: "1994-01-01" }), j), "not_eligible");
  assert.equal(verdict(P({ category: "OBC", dob: "1980-01-01" }), j), "not_eligible");
});

test("a doubtful cut-off date only matters near the limit", () => {
  const j = J({ age: { max: 30, on: "2025-02-01", altOn: ["2026-12-01"], doubt: "Odd date." } });
  assert.equal(verdict(P({ dob: "1999-01-01" }), j), "eligible");
  assert.equal(verdict(P({ dob: "1996-01-01" }), j), "confirm");
  assert.equal(verdict(P({ dob: "1990-01-01" }), j), "not_eligible");
});

test("education: any subject, listed subject, close subject, wrong subject", () => {
  const j = J({ edu: { text: "x", anyOf: [{ need: "degree", fields: ["eng-elec"], maybe: ["eng-eee"] }] } });
  assert.equal(verdict(P({ quals: { degree: "eng-elec" } }), j), "eligible");
  assert.equal(verdict(P({ quals: { degree: "eng-eee" } }), j), "confirm");
  assert.equal(verdict(P({ quals: { degree: "other" } }), j), "confirm");
  assert.equal(verdict(P(), j), "not_eligible");
  assert.equal(verdict(P({ quals: { degree: null } }), J()), "not_eligible");
});

test("a graduate can still qualify through an ITI or 12th, unless the notice excludes them", () => {
  const edu = { text: "ITI", anyOf: [{ need: "iti", fields: ["fitter"] }] };
  const p = P({ quals: { iti: "fitter", degree: "eng-mech" } });
  assert.equal(verdict(p, J({ edu })), "eligible");
  assert.equal(verdict(p, J({ edu: { ...edu, excludes: { degree: ["eng-mech"], text: "No engineers." } } })), "not_eligible");
});

test("demanding extra conditions give 'please confirm'; ordinary ones become a checklist", () => {
  assert.equal(verdict(P(), J({ needs: ["2 years' experience"] })), "confirm");
  const r = evaluateJob(P(), J({ checks: ["60% marks"] }), "2026-12-29");
  assert.equal(r.verdict, "eligible");
  assert.deepEqual(r.posts[0].checks, ["60% marks"]);
});

test("state, gender and disability limits", () => {
  const src = {};
  const dom = (mode) => J({ src, domicile: { states: ["JK"], mode, text: "J&K only" } });
  assert.equal(verdict(P(), dom("required")), "not_eligible");
  assert.equal(verdict(P(), dom("confirm")), "confirm");
  assert.equal(verdict(P({ state: "JK" }), dom("required")), "eligible");
  const women = J({ posts: [{ id: "p", gender: ["F"] }] });
  assert.equal(verdict(P(), women), "not_eligible");
  assert.equal(verdict(P({ gender: "F" }), women), "eligible");
  assert.equal(verdict(P({ pwbd: true }), J({ posts: [{ id: "p", noPwBD: true }] })), "not_eligible");
  const only = J({ pwbdOnly: true });
  assert.equal(verdict(P(), only), "not_eligible");
  assert.equal(verdict(P({ pwbd: true }), only), "eligible");
});

test("a post with no school level is open to people who left school early", () => {
  const j = J({ edu: { text: "No minimum schooling", anyOf: [{ need: "none" }] } });
  assert.equal(verdict(P({ quals: { class10: false, class12: null, degree: null } }), j), "eligible");
  assert.equal(verdict(P(), j), "eligible");
});

test("near misses: one failed rule, and age within 5 years", () => {
  const near = (p, j) => evaluateJob(p, j, "2026-12-29").near;
  assert.equal(near(P({ dob: "1995-01-01" }), J()), true);
  assert.equal(near(P({ dob: "1980-01-01" }), J()), false);
  assert.equal(near(P({ dob: "1995-01-01", quals: { degree: null } }), J()), false);
  assert.equal(near(P({ quals: { degree: null } }), J()), false);
});

test("a recruitment with a doubtful closing date is never plain 'eligible'", () => {
  assert.equal(verdict(P(), J({ dateDoubt: "Two dates." })), "confirm");
});

test("the share line holds only a number", () => {
  assert.equal(shareText.length, 1);
  assert.equal(shareText(14), "I qualify for 14 open government jobs and apprenticeships. Check yours in a minute:");
  assert.equal(shareText(1), "I qualify for 1 open government job or apprenticeship. Check yours in a minute:");
});

test("form answers: hidden fields are ignored when the level does not need them", () => {
  const f = { dob: "2000-01-01", category: "UR", gender: "F", state: "UP", level: "12", stream: "pcm", degree: "bcom", iti: "fitter", pg: "mca", hasDiploma: true, diploma: "civil" };
  assert.deepEqual(buildProfile(f).quals, { class10: true, class12: "pcm", iti: null, diploma: null, degree: null, pg: null });
  assert.equal(buildProfile({ ...f, hasIti: true }).quals.iti, "fitter");
  assert.equal(buildProfile({ ...f, level: "10" }).quals.class12, null);
  assert.equal(buildProfile({ ...f, level: "below10" }).quals.class10, false);
  assert.equal(buildProfile({ ...f, level: "degree", stream: "none" }).quals.class12, null);
});

test("the engine does not change its inputs", () => {
  const p = P(), j = J(), before = JSON.stringify([p, j]);
  matchAll(p, [j], "2026-12-29"); evaluatePost(p, j, j.posts[0]);
  assert.equal(JSON.stringify([p, j]), before);
});

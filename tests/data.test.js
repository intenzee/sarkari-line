// Checks the real data. The birth-date tables below are printed in the official notices,
// so they test the engine against the recruiters' own answers.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { isMarks, validateJobs } from "../src/validate.js";
import { addDays, evaluatePost, statusOn, evaluateJob } from "../src/engine.js";

const data = JSON.parse(await readFile(new URL("../data/jobs.json", import.meta.url), "utf8"));
const job = (id) => data.jobs.find((j) => j.id === id);
const TODAY = "2026-12-29";
const quals = (o) => ({ class10: true, class12: "pcm", iti: null, diploma: null, degree: null, pg: null, ...o });
const person = (o) => ({ dob: "2001-01-01", category: "UR", gender: "M", state: "DL", pwbd: false, esm: false, ...o, quals: quals(o.quals) });
const ageOk = (p, id, postId) => {
  const j = job(id), post = postId ? j.posts.find((x) => x.id === postId) : j.posts[0];
  return evaluatePost(p, j, post).reasons.find((r) => r.rule === "age").state;
};
/** The person is inside [from, to] and outside one day either side. */
const range = (o, id, from, to, postId) => {
  const at = (dob) => ageOk(person({ ...o, dob }), id, postId);
  assert.equal(at(from), "yes", `${id} ${JSON.stringify(o)} ${from}`);
  assert.equal(at(addDays(from, -1)), "no", `${id} ${JSON.stringify(o)} day before ${from}`);
  assert.equal(at(to), "yes", `${id} ${to}`);
  assert.equal(at(addDays(to, 1)), "no", `${id} day after ${to}`);
};

test("the data file has no mistakes", () => assert.deepEqual(validateJobs(data), []));

test("no job had already closed on the day it was checked", () => {
  for (const j of data.jobs) assert.notEqual(statusOn(j, j.checkedOn), "closed", j.id);
});

test("Western Railway: the birth-date table on page 2", () => {
  const id = "wr-apprentices", to = "2012-01-23";
  range({ category: "UR" }, id, "2003-01-24", to);
  range({ category: "EWS" }, id, "2003-01-24", to);
  range({ category: "SC" }, id, "1998-01-24", to);
  range({ category: "ST" }, id, "1998-01-24", to);
  range({ category: "OBC" }, id, "2000-01-24", to);
  range({ category: "UR", pwbd: true }, id, "1993-01-24", to);
  range({ category: "SC", pwbd: true }, id, "1988-01-24", to);
  range({ category: "OBC", pwbd: true }, id, "1990-01-24", to);
});

test("UP Police: the birth-date table on pages 4 and 5", () => {
  const id = "up-police-constable", to = "2008-07-01";
  range({ gender: "M" }, id, "2004-07-02", to);
  range({ gender: "F" }, id, "2001-07-02", to);
  for (const category of ["SC", "ST", "OBC"]) {
    range({ gender: "M", category, state: "UP" }, id, "1999-07-02", to);
    range({ gender: "F", category, state: "UP" }, id, "1996-07-02", to);
    range({ gender: "M", category, state: "BR" }, id, "2004-07-02", to); // relaxation is for UP natives only
  }
});

test("JKSSB Junior Engineer: the birth-date table on page 2", () => {
  const id = "jkssb-je-civil", to = "2008-01-01", state = "JK";
  range({ state }, id, "1986-01-01", to);
  for (const category of ["SC", "ST", "OBC", "EWS"]) range({ state, category }, id, "1983-01-01", to);
  range({ state, pwbd: true }, id, "1984-01-01", to);
});

test("UIIC, TGPSC, Navy and Uttarakhand: birth dates printed in the notice", () => {
  range({}, "uiic-assistant", "1996-11-30", "2005-11-30");
  range({ category: "OBC" }, "uiic-assistant", "1993-11-30", "2005-11-30");
  range({}, "tgpsc-technical", "1982-07-02", "2008-07-01");
  range({}, "navy-btech-2027", "2008-01-02", "2010-07-01");
  range({}, "uksssc-graduate", "1998-07-02", "2005-07-01", "patwari");
  range({ gender: "F" }, "uksssc-graduate", "1984-07-02", "2005-07-01", "supervisor");
});

test("BPSC uses one date for minimum age and another for maximum", () => {
  const at = (o) => ageOk(person(o), "bpsc-aedo");
  assert.equal(at({ dob: "2005-08-01" }), "yes"); // 21 on 01.08.2026
  assert.equal(at({ dob: "2005-08-02" }), "no");
  assert.equal(at({ dob: "1988-08-02" }), "yes"); // under 37 on 01.08.2025
  assert.equal(at({ dob: "1988-07-31" }), "no");
  assert.equal(at({ dob: "1986-01-01", gender: "F" }), "yes"); // women: 40
  assert.equal(at({ dob: "1984-01-01", category: "SC", state: "BR" }), "yes"); // SC: 42
  assert.equal(at({ dob: "1984-01-01", category: "SC", state: "UP" }), "no");
});

test("ICAR: the last date moved, but age still counts on 17.12.2026", () => {
  const agri = { quals: { degree: "bsc-agri" } };
  assert.equal(job("asrb-t3-t4").closes, "2027-01-06");
  assert.equal(ageOk(person({ ...agri, dob: "2005-12-17" }), "asrb-t3-t4"), "yes");
  assert.equal(ageOk(person({ ...agri, dob: "2005-12-18" }), "asrb-t3-t4"), "no"); // 21 before the last date, but too late
});

test("MPPSC: relaxations are only for Madhya Pradesh natives, with two different limits", () => {
  const at = (o, post) => ageOk(person(o), "mppsc-sse-2027", post);
  assert.equal(at({ dob: "1987-01-02" }, "non-uni"), "yes");
  assert.equal(at({ dob: "1987-01-01" }, "non-uni"), "no"); // completes 40 on 01.01.2027
  assert.equal(at({ dob: "1983-01-01", gender: "F", state: "MP" }, "non-uni"), "yes");
  assert.equal(at({ dob: "1983-01-01", gender: "F", state: "UP" }, "non-uni"), "no");
  assert.equal(at({ dob: "1992-01-01" }, "uni"), "no");
  assert.equal(at({ dob: "1990-01-01", category: "SC", state: "MP" }, "uni"), "yes");
});

test("TNPSC: higher limits only for Tamil Nadu communities", () => {
  const at = (o, post) => ageOk(person(o), "tnpsc-ctse", post);
  assert.equal(at({ dob: "1991-07-02" }, "eb"), "yes");
  assert.equal(at({ dob: "1991-07-01" }, "eb"), "no"); // completes 35
  assert.equal(at({ dob: "1987-01-01", category: "SC", state: "TN" }, "eb"), "yes");
  assert.equal(at({ dob: "1975-01-01", category: "OBC", state: "TN" }, "ae"), "yes"); // no maximum
  assert.equal(at({ dob: "1975-01-01", category: "OBC", state: "KA" }, "ae"), "no");
});

test("every shown yes or no on age, education, state or gender has a source line", () => {
  for (const j of data.jobs) for (const r of evaluateJob(person({ quals: { degree: "ba" } }), j, TODAY).posts)
    for (const x of r.reasons) if (["age", "education", "domicile", "gender"].includes(x.rule)) assert.ok(x.src?.t && x.src.p, `${j.id}/${r.post.id}: ${x.rule}`);
});
test("marks a person must have are asked about, never left as a side note", () => {
  for (const t of ["At least 55% marks.", "Your degree is first class.", "You passed with at least second class.", "At least 50% marks (45% for SC and disability seats)."]) assert.ok(isMarks(t), t);
  for (const t of ["You have a SADAREM or Medical Board certificate showing 40% or more disability.", "The notice says 60% of this post is reserved for ex-servicemen.", "The pay is your last salary plus 20%.", "You studied Punjabi up to class 8."]) assert.ok(!isMarks(t), t);
  const one = data.jobs[0], put = (post) => validateJobs({ jobs: [{ ...one, posts: [{ ...one.posts[0], ...post }] }] }).filter((e) => e.includes("marks belong"));
  assert.equal(put({ checks: ["At least 60% marks."] }).length, 1); assert.equal(put({ needs: ["At least 60% marks."] }).length, 0);
});

// More real notices: limits printed in the notices themselves.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { evaluatePost } from "../src/engine.js";

const { jobs } = JSON.parse(await readFile(new URL("../data/jobs.json", import.meta.url), "utf8"));
const quals = (o) => ({ class10: true, class12: "pcm", iti: null, diploma: null, degree: null, pg: null, ...o });
const check = (id, o, postId) => {
  const j = jobs.find((x) => x.id === id), post = postId ? j.posts.find((x) => x.id === postId) : j.posts[0];
  return evaluatePost({ category: "UR", gender: "M", state: "DL", pwbd: false, esm: false, ...o, quals: quals(o.quals) }, j, post);
};
const rule = (r, name) => r.reasons.find((x) => x.rule === name)?.state;
const age = (id, o, postId) => rule(check(id, o, postId), "age");

test("J&K Police: born 01.01.1998 to 01.01.2008, the same for every category", () => {
  for (const id of ["jkssb-constable-executive", "jkssb-constable-armed", "jkssb-sub-inspector", "jkssb-constable-telecom"]) for (const category of ["UR", "SC", "OBC"]) {
    assert.equal(age(id, { dob: "1998-01-01", category, state: "JK" }), "yes", id);
    assert.equal(age(id, { dob: "1997-12-31", category, state: "JK" }), "no", id);
    assert.equal(age(id, { dob: "2008-01-02", category, state: "JK" }), "no", id);
  }
  assert.equal(rule(check("jkssb-constable-armed", { dob: "2002-01-01", state: "UP" }), "domicile"), "no");
});
test("J&K Junior Assistant: 01.01.1986, 1983 for SC, 1984 with a disability", () => {
  const id = "jkssb-junior-assistant", state = "JK";
  assert.equal(age(id, { dob: "1986-01-01", state }), "yes"); assert.equal(age(id, { dob: "1985-12-31", state }), "no");
  assert.equal(age(id, { dob: "1983-01-01", state, category: "SC" }), "yes"); assert.equal(age(id, { dob: "1982-12-31", state, category: "SC" }), "no");
  assert.equal(age(id, { dob: "1984-01-01", state, pwbd: true }), "yes"); assert.equal(age(id, { dob: "1983-12-31", state, pwbd: true }), "no");
});
test("J&K Warder: 12th pass is the highest allowed, so a graduate is turned down", () => {
  assert.equal(rule(check("jkssb-warder", { dob: "2000-01-01", state: "JK" }), "education"), "yes");
  assert.equal(rule(check("jkssb-warder", { dob: "2000-01-01", state: "JK", quals: { degree: "ba" } }), "education"), "no");
});
test("Ladakh: 40 years, 45 for ST, and reserved seats", () => {
  const id = "lssssb-matric", state = "LA";
  assert.equal(age(id, { dob: "1981-01-01", state, category: "ST" }), "yes"); assert.equal(age(id, { dob: "1980-12-31", state, category: "ST" }), "no");
  assert.equal(rule(check(id, { dob: "2000-01-01", state, category: "UR" }, "driver"), "category"), "no");
});
test("CRPF: two dates for counting age give 'please confirm' only near the edge", () => {
  const p = "xray", id = "crpf-paramedical-2027", q = { quals: { diploma: "radiography" } };
  assert.equal(age(id, { dob: "2004-01-01", ...q }, p), "yes");
  assert.equal(age(id, { dob: "2002-01-15", ...q }, p), "maybe"); // 24 on 1 January, 25 on 30 January
  assert.equal(age(id, { dob: "1996-01-01", ...q }, p), "no");
});
test("Navy: printed birth dates, and men only for the submarine branches", () => {
  const id = "navy-ssc-jan-2028", q = { quals: { degree: "eng-mech" } };
  assert.equal(age(id, { dob: "2003-01-02", ...q }, "exec"), "yes"); assert.equal(age(id, { dob: "2003-01-01", ...q }, "exec"), "no");
  assert.equal(age(id, { dob: "2008-07-02", ...q }, "exec"), "no");
  assert.equal(rule(check(id, { dob: "2004-05-05", gender: "F", ...q }, "sub-eng"), "gender"), "no");
});
test("Kerala High Court has only an oldest birth date; NLC gives no age figure", () => {
  assert.equal(age("kerala-hc-esewa", { dob: "1981-01-01" }), "yes"); assert.equal(age("kerala-hc-esewa", { dob: "1980-12-31" }), "no");
  assert.equal(age("nlc-apprentices-2026", { dob: "2003-01-01", state: "TN" }), "maybe");
});
test("Madras High Court: Puducherry counts with Tamil Nadu for category limits", () => {
  const o = { dob: "1988-01-01", category: "OBC", quals: { degree: "ba" } };
  assert.equal(age("madras-hc-2026", { ...o, state: "TN" }), "yes"); assert.equal(age("madras-hc-2026", { ...o, state: "PY" }), "yes"); assert.equal(age("madras-hc-2026", { ...o, state: "KL" }), "no");
  assert.equal(rule(check("madras-hc-2026", { dob: "2000-01-01", quals: { class10: false, class12: null } }, "bearer"), "education"), "maybe"); // the form does not ask about 8th
});
test("BPSC Agriculture: a person over the limit who was within it earlier must confirm", () => {
  const o = { category: "UR", state: "BR", quals: { degree: "bsc-agri" } };
  assert.equal(age("bpsc-agriculture-2026", { ...o, dob: "1988-08-01" }, "plant"), "maybe");
  assert.equal(age("bpsc-agriculture-2026", { ...o, dob: "1985-06-01" }, "plant"), "no");
  assert.equal(age("bpsc-agriculture-2026", { ...o, dob: "1985-06-01" }, "chem"), "maybe");
});
test("KPTCL: 40, 43 for OBC, 45 for SC and ST", () => {
  const at = (dob, category) => age("kptcl-powerman-2027", { dob, category, state: "KA" });
  assert.equal(at("1984-06-01", "OBC"), "yes"); assert.equal(at("1984-06-01", "UR"), "no"); assert.equal(at("1982-06-01", "SC"), "yes");
});

// Notices added on 29 December 2026.
const any = (id, o, yes, no, postId) => { assert.equal(age(id, { ...o, dob: yes }, postId), "yes", `${id} ${yes}`); assert.equal(age(id, { ...o, dob: no }, postId), "no", `${id} ${no}`); };
test("UP Police Sub-Inspector: one day apart for civil police and PAC, men only for PAC", () => {
  const id = "up-police-sub-inspector", state = "UP";
  any(id, { state }, "1998-07-02", "1998-07-01", "civil"); any(id, { state }, "1998-07-01", "1998-06-30", "pac");
  any(id, { state, category: "SC" }, "1993-07-02", "1993-07-01", "civil");
  assert.equal(age(id, { state: "BR", category: "SC", dob: "1995-01-01" }, "civil"), "no");
  assert.equal(rule(check(id, { state, gender: "F", dob: "2000-01-01" }, "pac"), "gender"), "no");
  assert.equal(rule(check(id, { state, gender: "F", dob: "2000-01-01" }, "civil"), "gender") ?? "yes", "yes");
});
test("UP Police clerk and Odisha: birth dates printed in the notices", () => {
  any("up-police-clerk-accounts", { state: "UP" }, "1998-07-01", "1998-06-30", "clerk");
  any("up-police-clerk-accounts", { state: "UP", category: "SC" }, "1993-07-01", "1993-06-30", "clerk");
  any("ossc-technical-2026", { state: "OD" }, "1984-01-02", "1984-01-01"); any("ossc-technical-2026", { state: "OD" }, "2005-01-01", "2005-01-02");
  any("ossc-technical-2026", { state: "OD", gender: "F" }, "1979-01-02", "1979-01-01");
});
test("Uttarakhand Draughtsman: 21 for Irrigation, 18 for the Forest Department", () => {
  const id = "uksssc-draughtsman", state = "UK";
  any(id, { state }, "2005-07-01", "2005-07-02", "irrigation"); any(id, { state }, "2008-07-01", "2008-07-02", "forest"); any(id, { state }, "1984-07-02", "1984-07-01", "forest");
  any(id, { state, category: "SC" }, "1979-07-02", "1979-07-01", "forest");
  assert.equal(rule(check(id, { state, dob: "2000-01-01", quals: { diploma: "civil" } }, "irrigation"), "education"), "yes");
});
test("Chhattisgarh State Service: 30 for outsiders, 40 for residents, never above 45", () => {
  const id = "cgpsc-state-service-2026";
  assert.equal(age(id, { state: "UP", dob: "1996-06-01" }, "other"), "yes"); assert.equal(age(id, { state: "UP", dob: "1994-06-01" }, "other"), "no");
  assert.notEqual(age(id, { state: "CG", dob: "1986-06-01" }, "other"), "no"); assert.equal(age(id, { state: "CG", dob: "1984-06-01" }, "other"), "no");
  assert.notEqual(age(id, { state: "CG", category: "SC", dob: "1981-06-01" }, "other"), "no"); assert.equal(age(id, { state: "CG", category: "SC", gender: "F", dob: "1979-06-01" }, "other"), "no");
});
test("J&K Advt 12: matric to 12th for drivers, licence always needs confirming", () => {
  const id = "jkssb-advt-12", state = "JK", dob = "1995-01-01";
  any(id, { state }, "1986-01-01", "1985-12-31", "library"); any(id, { state, category: "SC" }, "1983-01-01", "1982-12-31", "library");
  assert.equal(rule(check(id, { state, dob, quals: { degree: "ba" } }, "driver"), "education"), "no");
  assert.notEqual(check(id, { state, dob }, "driver").verdict, "eligible");
  assert.equal(rule(check(id, { state, dob, quals: { diploma: "radiography" } }, "xray"), "education"), "yes");
  assert.equal(rule(check(id, { state: "UP", dob }, "library"), "domicile"), "no");
});
test("MP Forest: 40 and 33 must not be completed, science or engineering degree", () => {
  const id = "mppsc-forest-2027", state = "DL";
  any(id, { state }, "1987-01-02", "1987-01-01", "acf"); any(id, { state }, "1994-01-02", "1994-01-01", "ranger");
  assert.equal(rule(check(id, { state, dob: "2000-01-01", quals: { degree: "ba" } }, "acf"), "education"), "no");
  assert.notEqual(check(id, { state: "MP", category: "OBC", dob: "2000-01-01", quals: { degree: "bsc-pcm" } }, "ranger").verdict, "eligible");
});
test("Maharashtra driver: 38 plus the one-time extra year, 43 plus one for reserved categories", () => {
  const id = "mh-transport-driver", state = "MH";
  assert.equal(age(id, { state, dob: "1988-03-01" }), "yes"); assert.equal(age(id, { state, dob: "1987-01-01" }), "no");
  assert.equal(age(id, { state, category: "OBC", dob: "1983-03-01" }), "yes"); assert.equal(age(id, { state, category: "OBC", dob: "1982-01-01" }), "no");
  assert.equal(rule(check(id, { state: "UP", dob: "1995-01-01" }), "domicile"), "no");
});
test("Contract and executive posts never say a plain yes when experience is needed", () => {
  const q = { class12: "pcm", diploma: "elec", degree: "eng-elec", pg: "ca-cma" }, dob = "1996-01-01";
  for (const id of ["wapcos-field-staff", "nalco-executives", "ecil-advt-13"]) for (const p of jobs.find((j) => j.id === id).posts)
    assert.notEqual(check(id, { dob, quals: q }, p.id).verdict, "eligible", `${id}/${p.id}`);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { WORK, mainWork, workOf } from "../src/work.js";

const job = (title, posts = [], more = {}) => ({ title, posts: posts.map((name) => ({ name })), ...more });
const { jobs } = JSON.parse(readFileSync(new URL("../data/jobs.json", import.meta.url)));

test("posts land in the kind of work a reader expects", () => {
  assert.deepEqual(workOf(job("Constable (GD)")), ["police"]);
  assert.deepEqual(workOf(job("Hospital posts", ["Staff Nurse", "Pharmacist"])), ["nurse"]);
  assert.deepEqual(workOf(job("Lower Division Clerk")), ["clerk"]);
  assert.deepEqual(workOf(job("Junior Engineer (Civil)")), ["engineer"]);
  assert.deepEqual(workOf(job("High School Teacher")), ["teacher"]);
  assert.deepEqual(workOf(job("Junior Coach (12 sports)")), ["teacher"]);
  assert.deepEqual(workOf(job("Bill Collector")), ["clerk"]);
  assert.deepEqual(workOf(job("Water Operator (pump operator)")), ["technician"]);
  assert.deepEqual(workOf(job("Revenue Servant (Kotwal)")), ["helper"]);
});

test("look-alike names do not land in the wrong group", () => {
  assert.ok(!workOf(job("Revenue Sub-Inspector")).includes("police"));
  assert.ok(!workOf(job("Para-Medical Officer")).includes("doctor"));
  assert.ok(!workOf(job("Senior Veterinary Pharmacist")).includes("nurse"));
  assert.ok(!workOf(job("Laboratory Technician")).includes("technician"));
  assert.ok(!workOf(job("Graduate Engineer Apprentice")).includes("engineer"));
});

test("apprentice and walk-in come from the kind of job and the interview note", () => {
  assert.ok(workOf(job("Trade posts", ["Fitter"], { kind: "Apprenticeship (1 year)" })).includes("apprentice"));
  assert.ok(workOf(job("Assistant", [], { opensNote: "This is a walk-in interview." })).includes("walkin"));
});

test("every group is used, and nearly every checked job has one", () => {
  const got = jobs.map(workOf), used = new Set(got.flat());
  for (const [id] of WORK) assert.ok(used.has(id), id);
  assert.ok(got.filter((w) => !w.length).length <= jobs.length * 0.05);
});

test("the main kind of work is the one with the most seats", () => {
  const posts = [{ name: "Peon", vacancies: 3 }, { name: "Constable", vacancies: 90 }];
  assert.equal(mainWork({ title: "Several posts", posts }), "police");
});

test("less common post names land in a sensible group", () => {
  for (const [name, id] of [["Anganwadi Worker", "social"], ["Hindi Translator", "officer"], ["Research Associate I", "science"], ["Multi Tasking Staff", "helper"], ["Deputy Commandant (Pilot)", "police"], ["Contract Radiologist", "doctor"], ["Personal Assistant", "clerk"]]) assert.ok(workOf(job(name)).includes(id), name);
  assert.ok(!workOf(job("Medical Physicist")).includes("doctor"));
});

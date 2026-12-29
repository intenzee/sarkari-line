// Tries many different people on every post. One part per category, so the parts can run side by side.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { matchAll } from "../src/engine.js";
import { CATEGORIES, DEGREES, GENDERS, STATES } from "../src/options.js";

const TODAY = "2026-12-29", DOBS = ["2010-01-01", "2002-02-28", "1990-07-01", "1975-05-05"], BAD = /undefined|NaN|null/;

export async function tryAll(category) {
  const { jobs } = JSON.parse(await readFile(new URL("../data/jobs.json", import.meta.url), "utf8"));
  const at = CATEGORIES.findIndex(([c]) => c === category), part = GENDERS.length * 4 * DOBS.length * STATES.length;
  test(`every combination of answers gives a complete, explained result: ${category}`, () => {
    assert.ok(at >= 0);
    let n = at * part;
    for (const [gender] of GENDERS) for (const pwbd of [false, true]) for (const esm of [false, true]) for (const dob of DOBS) for (const [i, [state]] of STATES.entries()) {
      const degree = DEGREES[(n + i) % DEGREES.length][0];
      const m = matchAll({ dob, category, gender, state, pwbd, esm, quals: { class10: true, class12: "pcm", iti: "fitter", diploma: "civil", degree, pg: null } }, jobs, TODAY);
      const all = [...m.eligible, ...m.confirm, ...m.near, ...m.others, ...m.upcoming];
      assert.equal(all.length, jobs.length);
      for (const r of all) for (const p of r.posts) {
        if (!p.reasons.length) assert.fail(`${r.job.id}/${p.post.id}: no reasons`);
        for (const x of p.reasons) if (BAD.test(x.text)) assert.fail(`${r.job.id}: ${x.text}`);
        if (p.verdict === "not_eligible" && !p.misses.length) assert.fail(`${r.job.id}/${p.post.id}: no reason for the no`);
        if (p.verdict === "eligible" && !p.reasons.every((x) => x.state === "yes")) assert.fail(`${r.job.id}/${p.post.id}: yes with an open question`);
      }
      n++;
    }
    assert.equal(n, (at + 1) * part);
  });
}

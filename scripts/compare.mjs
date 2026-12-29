// Stops a bad collection from going online. Run after `npm run collect`:
//   node scripts/compare.mjs old-notices.json
// Government sites may block a server or be down together. Old notices are dropped after 14 days, so a bad run must not be saved.
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

export const answered = (d) => Object.values(d.status).filter((s) => !s.error).length;

/** Reasons not to publish `now`. An empty list means it is safe. */
export function problems(old, now, sources, { sites = 0.9, notices = 0.8 } = {}) {
  const out = [], a = answered(now), b = answered(old);
  if (a < sources * sites) out.push(`only ${a} of ${sources} websites answered, and at least ${Math.ceil(sources * sites)} must`);
  if (a < b * sites) out.push(`${a} websites answered, down from ${b}`);
  if (now.notices.length < old.notices.length * notices) out.push(`${now.notices.length} notices, down from ${old.notices.length}`);
  if (!(Date.parse(now.collectedAt) > Date.parse(old.collectedAt))) out.push("the new file is not newer than the old one");
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const read = async (p) => JSON.parse(await readFile(p, "utf8"));
  const [old, now, sources] = await Promise.all([read(process.argv[2]), read(new URL("../data/notices.json", import.meta.url)), read(new URL("../data/sources.json", import.meta.url))]);
  const bad = problems(old, now, sources.length);
  console.log(`Websites that answered: ${answered(old)} before, ${answered(now)} now, of ${sources.length}. Notices: ${old.notices.length} before, ${now.notices.length} now.`);
  if (bad.length) { console.error(`Not safe to publish: ${bad.join("; ")}.`); process.exit(1); }
  console.log("Safe to publish.");
}

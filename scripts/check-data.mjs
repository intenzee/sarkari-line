import { readFile } from "node:fs/promises";
import { validateJobs } from "../src/validate.js";
import { statusOn } from "../src/engine.js";

const data = JSON.parse(await readFile(new URL("../data/jobs.json", import.meta.url), "utf8"));
const errors = validateJobs(data);
const now = new Date();
const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
const count = { open: 0, upcoming: 0, closed: 0 };
data.jobs.forEach((j) => count[statusOn(j, today)]++);
console.log(`${data.jobs.length} recruitments, ${data.jobs.reduce((n, j) => n + j.posts.length, 0)} posts. Today: ${count.open} open, ${count.upcoming} opening soon, ${count.closed} closed.`);
if (errors.length) { console.error(errors.join("\n")); process.exit(1); }
console.log("No problems found in the data file.");

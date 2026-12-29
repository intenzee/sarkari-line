// Finds every text the site can show, so that none is left without Hindi.
import { readFile, readdir } from "node:fs/promises";
import * as options from "../src/options.js";
import { QUALS, SECTIONS } from "../src/render.js";
import { keyOf } from "../src/i18n.js";

const at = (p) => new URL(`../${p}`, import.meta.url);

/** Reads one "…" or `…` that starts at i. For `…` it also returns the pieces between the values. */
function literal(s, i) {
  const q = s[i], parts = [""];
  for (i++; s[i] !== q; i++) {
    if (s[i] === "\\") { const c = s[++i]; parts[parts.length - 1] += c === "n" ? "\n" : c; continue; }
    if (q === "`" && s.startsWith("${", i)) {
      let depth = 1;
      for (i += 2; depth; i++) { if (s[i] === "`" || s[i] === '"') i = literal(s, i).end - 1; else if (s[i] === "{") depth++; else if (s[i] === "}") depth--; }
      i--; parts.push(""); continue;
    }
    parts[parts.length - 1] += s[i];
  }
  return { parts, end: i + 1 };
}
/** All texts inside tr(…), tr`…` and trAll([…]), and nouns given to count(), plural() and s1(). */
export function textsOf(code) {
  const out = new Set();
  for (const m of code.matchAll(/\btr`/g)) out.add(keyOf(literal(code, m.index + 2).parts));
  for (const m of code.matchAll(/\b(tr|trAll|count|plural|s1)\(/g)) {
    let i = m.index + m[0].length, depth = 1;
    const found = [];
    for (; depth && i < code.length; i++) {
      if (code[i] === '"') { const l = literal(code, i); found.push([l.parts[0], code.slice(0, i).trimEnd().slice(-3)]); i = l.end - 1; }
      else if (code[i] === "`") i = literal(code, i).end - 1;
      else if (code[i] === "(") depth++; else if (code[i] === ")") depth--;
    }
    const nouns = found.filter(([, before]) => !before.endsWith("==")).map(([x]) => x); // skips values that are only compared
    nouns.forEach((x) => out.add(x));
    if (/count|plural/.test(m[1]) && nouns.length > 1 && code.slice(m.index, i).includes(" ? ")) throw new Error(`Choose outside, not inside: ${code.slice(m.index, i)}`); // its plurals would be missed
    if (/count|plural/.test(m[1]) && nouns.length === 1) out.add(`${nouns[0]}s`);
  }
  out.delete("");
  return out;
}
/** Every text the browser scripts can show. */
export async function textsIn() {
  const out = new Set("Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec January February March April June July August September October November December Choose Day Month Year State".split(" "));
  for (const f of (await readdir(at("src"))).filter((x) => x.endsWith(".js") && x !== "i18n.js")) for (const t of textsOf(await readFile(at(`src/${f}`), "utf8"))) out.add(t);
  for (const list of Object.values(options)) if (Array.isArray(list)) for (const [, t] of list) out.add(t);
  for (const [, t] of QUALS) out.add(t);
  for (const s of Object.values(SECTIONS)) out.add(s.name);
  return [...out];
}
/** Puts the words between tags of one of our own page files into the current language. */
export const inPage = (html, tr) => html.replace(/>([^<>]*[A-Za-z][^<>]*)</g, (_, s) => `>${s.replace(/\S(?:[^]*\S)?/, (x) => tr(x))}<`);

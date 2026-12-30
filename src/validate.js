// Checks the jobs file for mistakes. Used by the tests and by `npm run check`.
import { CATEGORIES, DEGREES, DIPLOMAS, PGS, STATES, STREAMS12, TRADES } from "./options.js";
import { isValidDate } from "./engine.js";

const ids = (l) => new Set(l.map(([k]) => k));
const FIELDS = { 12: ids(STREAMS12), iti: ids(TRADES), diploma: ids(DIPLOMAS), degree: ids(DEGREES), pg: ids(PGS) };
// Official websites that have no secure (https) address at all. Tried on 29 December 2026. The job page tells the reader.
export const HTTP_ONLY = new Set(["npcc.gov.in", "tapiriverfront.com", "ullalcity.mrc.gov.in"]);
const secure = (u) => { try { const x = new URL(u); return x.protocol === "https:" || (x.protocol === "http:" && HTTP_ONLY.has(x.hostname)); } catch { return false; } };
const CATS = ids(CATEGORIES), ST = ids(STATES);

// Marks a person must have. The form does not ask for them, so they belong under "needs", which gives "please confirm".
export const isMarks = (t) => /\d ?%|first[ -]class|first division|second[ -]class/i.test(t) && !/disability|reserved for ex-servicemen|salary/i.test(t.replace(/disability seats/gi, ""));

export function validateJobs(data) {
  const errors = [], seen = new Set();
  const bad = (where, msg) => errors.push(`${where}: ${msg}`);
  const fields = (where, need, list) => {
    if (list === "any" || list === undefined) return;
    for (const f of list) if (!FIELDS[need]?.has(f)) bad(where, `unknown ${need} "${f}"`);
  };
  const age = (w, a) => {
    if (!a) return bad(w, "no age rule");
    if (!a.unstated && !a.max && !a.bornFrom && !a.min) bad(w, "age rule is empty");
    if (a.altExtra && !a.doubt) bad(w, "altExtra needs a doubt sentence");
    for (const k of ["on", "minOn", "bornFrom", "bornTo"]) if (a[k] && !isValidDate(a[k])) bad(w, `bad date in age.${k}`);
    if ((a.min || a.max) && !a.on) bad(w, "age limit has no cut-off date");
    if (a.min && a.max && a.min >= a.max) bad(w, "min age is not below max age");
    if (a.altOn && !a.doubt) bad(w, "altOn needs a doubt sentence");
  };
  const quotes = (w, src) => {
    for (const [k, s] of Object.entries(src || {})) {
      if (!s.t || s.t.length < 2) bad(w, `empty quote for ${k}`);
      if (!Number.isInteger(s.p) || s.p < 1) bad(w, `no page number for ${k}`);
    }
  };
  for (const j of data.jobs) {
    const w = j.id || "(no id)";
    if (seen.has(w)) bad(w, "id used twice"); seen.add(w);
    for (const k of ["id", "title", "org", "level", "kind", "closes", "notice", "apply", "checkedOn"]) if (!j[k]) bad(w, `missing ${k}`);
    for (const k of ["notice", "apply", "extraNotice"]) if (j[k] && !secure(j[k])) bad(w, `${k} must be an https link`);
    if (/freejobalert|sarkari|testbook|adda247|careerpower/i.test(j.notice + j.apply)) bad(w, "link is not an official site");
    if (!isValidDate(j.closes)) bad(w, "bad closing date");
    if (j.opens && !isValidDate(j.opens)) bad(w, "bad opening date");
    if (j.posted && (!isValidDate(j.posted) || j.posted > j.checkedOn || j.posted > j.closes)) bad(w, "bad posting date");
    if (!j.opens && !j.opensNote) bad(w, "no opening date, and no opensNote to say why");
    if (j.opens && j.opens > j.closes) bad(w, "opens after it closes");
    if (!j.posts?.length) { bad(w, "no posts"); continue; }
    for (const k of ["dates", "age", "edu"]) if (!j.src?.[k]) bad(w, `no quote for ${k}`);
    quotes(w, j.src);
    if (j.domicile && !j.src.domicile) bad(w, "domicile rule has no quote");
    const sum = j.posts.reduce((n, p) => n + (p.vacancies || 0), 0);
    if (j.posts.every((p) => p.vacancies) && sum !== j.vacancies) bad(w, `posts add up to ${sum}, not ${j.vacancies}`);
    for (const o of [j, ...j.posts].flatMap((x) => [x, ...(x.edu?.anyOf || [])])) for (const t of o.checks || []) if (isMarks(t)) bad(w, `marks belong under needs, not checks: ${t}`);
    const pid = new Set();
    for (const p of j.posts) {
      const pw = `${w}/${p.id}`;
      if (pid.has(p.id)) bad(pw, "post id used twice"); pid.add(p.id);
      quotes(pw, p.src);
      age(pw, p.age || j.age);
      const relax = p.relax || j.relax;
      if (!relax) bad(pw, "no relaxation rule (use {\"none\": true} or {\"unclear\": true})");
      else if (!relax.none && !j.src.relax && !p.src?.relax) bad(pw, "relaxation has no quote");
      if (relax?.stateOnly && !ST.has(relax.stateOnly)) bad(pw, "unknown state in relax.stateOnly");
      if (p.gender && !(p.src?.gender || j.src.gender)) bad(pw, "gender rule has no quote");
      if ((p.noPwBD || p.pwbdOnly || j.pwbdOnly) && !(p.src?.pwbd || j.src.pwbd)) bad(pw, "disability rule has no quote");
      if (p.seats) {
        for (const c of Object.keys(p.seats)) if (!CATS.has(c)) bad(pw, `unknown category ${c}`);
        const n = Object.values(p.seats).reduce((a, b) => a + b, 0);
        if (n !== (p.vacancies ?? j.vacancies)) bad(pw, `seats add up to ${n}, not ${p.vacancies ?? j.vacancies}`);
      }
      const edu = p.edu || j.edu;
      if (!edu?.anyOf?.length || !edu.text) { bad(pw, "no education rule"); continue; }
      for (const a of edu.anyOf) {
        if (!["none", "8", "10", "12", "iti", "diploma", "degree", "pg"].includes(a.need)) bad(pw, `unknown level ${a.need}`);
        if (!["none", "8", "10"].includes(a.need)) { fields(pw, a.need, a.fields); fields(pw, a.need, a.maybe); }
        fields(pw, "degree", a.degreeFields);
      }
      for (const ex of [edu.excludes, j.excludesAll].filter(Boolean)) for (const k of ["degree", "diploma", "pg"]) if (ex[k]) fields(pw, k, ex[k]);
      for (const d of [p.domicile || j.domicile, p.language || j.language].filter(Boolean)) for (const s of d.states) if (!ST.has(s)) bad(pw, `unknown state ${s}`);
    }
  }
  return errors;
}

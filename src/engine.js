// Matching engine. Pure functions only: no page, no network, no clock. tr() only picks the words, never the answer.
// Dates are "YYYY-MM-DD" strings, which compare correctly as plain text.
import { DEGREES, DIPLOMAS, TRADES, PGS, STREAMS12, STATES, CATEGORIES, labelOf } from "./options.js";
import { tr } from "./i18n.js";

const DAY = 86400000;
const pad = (n) => String(n).padStart(2, "0");
const ms = (iso) => Date.UTC(...iso.split("-").map((v, i) => (i === 1 ? v - 1 : +v)));
export const addDays = (iso, n) => new Date(ms(iso) + n * DAY).toISOString().slice(0, 10);
export const daysBetween = (a, b) => Math.round((ms(b) - ms(a)) / DAY);

export function isValidDate(iso) {
  return /^\d{4}-\d{2}-\d{2}$/.test(iso || "") && new Date(ms(iso)).toISOString().slice(0, 10) === iso;
}

/** Same day `n` years earlier. 29 February falls back to 28 February. */
export function yearsBefore(iso, n) {
  const [y, m, d] = iso.split("-").map(Number);
  const last = new Date(Date.UTC(y - n, m, 0)).getUTCDate();
  return `${String(y - n).padStart(4, "0")}-${pad(m)}-${pad(Math.min(d, last))}`;
}

/** Completed years, months and days on a date. */
export function ageOn(dob, on) {
  let [y, m, d] = on.split("-").map(Number);
  const [by, bm, bd] = dob.split("-").map(Number);
  let years = y - by, months = m - bm, days = d - bd;
  if (days < 0) { months--; days += new Date(Date.UTC(y, m - 1, 0)).getUTCDate(); }
  if (months < 0) { years--; months += 12; }
  return { years, months, days };
}

const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
export const niceDate = (iso) => { const [y, m, d] = iso.split("-").map(Number); return `${d} ${tr(MONTHS[m - 1])} ${y}`; };
const ageText = (a) => tr`${a.years} years` + (a.months ? ` ${a.months} ${tr(a.months > 1 ? "months" : "month")}` : a.days ? ` ${a.days} ${tr(a.days > 1 ? "days" : "day")}` : "");

/** open | upcoming | closed. A job stays open for the whole of its last day. */
export function statusOn(job, today) {
  if (today > job.closes) return "closed";
  if (job.opens && today < job.opens) return "upcoming";
  return "open";
}

const YES = "yes", NO = "no", MAYBE = "maybe";
const row = (rule, state, text, src) => ({ rule, state, text, ...(src ? { src } : {}) });
const catName = (c) => (c === "UR" ? tr("General") : c);

/** Category that counts for this job: some states only give benefits to their own residents. */
function effective(profile, relax) {
  const outsider = relax.stateOnly && profile.state !== relax.stateOnly && !relax.alsoStates?.includes(profile.state);
  return { outsider, category: outsider ? "UR" : profile.category };
}

/** Works out how many extra years the notice gives this person. */
export function relaxationFor(profile, relax = {}, seats, base) {
  const { outsider, category } = effective(profile, relax);
  const parts = [], notes = [];
  if (relax.none) return { years: 0, maybeYears: 0, parts, notes };
  let cat = relax[category] || 0;
  if (outsider && profile.category !== "UR" && relax[profile.category])
    notes.push(tr`Category relaxation is only for residents of ${labelOf(STATES, relax.stateOnly)}.`);
  if (outsider && profile.pwbd && relax.PwBD && !relax.pwbdOutsider)
    notes.push(tr`Disability relaxation is only for residents of ${labelOf(STATES, relax.stateOnly)}.`);
  if (cat && relax.reservedOnly && seats && !seats[category]) {
    cat = 0; notes.push(tr`No seat is reserved for ${catName(category)} here, so the relaxation does not apply.`);
  }
  if (cat) parts.push(tr`${cat} for ${catName(category)}`);
  let years = cat, maybeYears = 0;

  const women = profile.gender === "F" && (!outsider || relax.womenAnyState) ? relax.women || 0 : 0;
  if (women) {
    if (relax.womenMax) { if (women > years) { years = women; parts.push(tr`${women} for women`); } }
    else { years += women; parts.push(tr`${women} for women`); }
  }
  const dis = profile.pwbd && (!outsider || relax.pwbdOutsider) ? relax.PwBD || 0 : 0;
  const askDis = dis && outsider && relax.pwbdOutsider === "ask";
  if (askDis) {
    maybeYears = dis; // the notice does not say if other states' residents get it
  } else if (dis) {
    if (relax.pwbd === "max") { if (dis > years) { years = dis; parts.length = 0; parts.push(tr`${dis} for disability`); } }
    else if (relax.pwbd === "unclear" && years) {
      // The notice does not say whether the two add up.
      maybeYears = Math.min(years, dis); years = Math.max(years, dis);
      parts.length = 0; parts.push(dis >= cat ? tr`${years} for disability` : tr`${years} for ${catName(category)}`);
    } else { years += dis; parts.push(tr`${dis} for disability`); }
  }
  if (profile.esm && relax.esm?.type === "limit" && base != null) {
    const extra = relax.esm[category] - base;
    if (extra > years) { years = extra; parts.length = 0; parts.push(tr`${extra} for ex-servicemen`); }
  }
  if (profile.esm && relax.esm?.type === "flat" && !(outsider && relax.esm.stateOnly)) { years += relax.esm.years; parts.push(tr`${relax.esm.years} for ex-servicemen`); }
  if (relax.state?.[profile.state]) {
    years += relax.state[profile.state]; parts.push(tr`${relax.state[profile.state]} for ${labelOf(STATES, profile.state)} domicile`);
  }
  return { years, maybeYears, parts, notes };
}

function checkAge(profile, age, relax, seats, src) {
  if (!age) return [];
  if (age.unstated) return [row("age", MAYBE, age.unstated, src.age)];
  const a = { ...age, ...(profile.gender === "F" && age.F ? age.F : {}) };
  const { dob } = profile;
  const on = a.on, minOn = a.minOn || on;
  const rows = [];

  const latest = a.bornTo || (a.min ? yearsBefore(minOn, a.min) : null);
  if (latest && dob > latest) {
    const early = daysBetween(latest, dob);
    return [{ over: early, near: early <= 2 * 366, ...row("age", NO, a.min && minOn
      ? tr`Too young: you must be ${a.min} by ${niceDate(minOn)}. Your age that day: ${ageText(ageOn(dob, minOn))}.`
      : tr`Too young: you must be born on or before ${niceDate(latest)}.`, src.age) }];
  }
  if (!a.max && !a.bornFrom) return [row("age", YES, tr("Your age is fine for this post."), src.age)];

  const { category, outsider } = effective(profile, relax);
  const table = (profile.gender === "F" && a.maxForF) || a.maxFor;
  const max = table?.[category] ?? a.max;
  const r = relaxationFor(profile, relax, seats, max);
  if (outsider && a.maxFor && profile.category !== "UR" && a.maxFor[profile.category])
    r.notes.push(tr`The higher limit for ${catName(profile.category)} is only for residents of ${labelOf(STATES, relax.stateOnly)}.`);

  // First birth date that is still young enough, for a limit counted on `day`.
  const first = (day, limit, extra) => {
    if (a.bornFrom && limit === a.max) return yearsBefore(a.bornFrom, extra);
    const edge = yearsBefore(day, limit + extra);
    return a.notCompleted ? addDays(edge, 1) : edge;
  };
  const capped = (extra) => (relax.cap && max ? Math.max(0, Math.min(extra, relax.cap - max)) : extra);
  const total = max != null ? max + capped(r.years) : null;
  const why = r.parts.length && max != null
    ? ` (${max} + ${r.parts.join(" + ")}${r.years > capped(r.years) ? tr`, capped at ${relax.cap}` : ""})` : "";
  const passes = (day, extra) => dob >= first(day, max, capped(extra));
  const suffix = r.notes.length ? " " + r.notes.join(" ") : "";
  const mine = on ? tr`Your age on ${niceDate(on)}: ${ageText(ageOn(dob, on))}` : "";

  const days = [on, ...(a.altOn || [])].filter(Boolean);
  const results = days.length ? days.map((d) => passes(d, r.years)) : [dob >= a.bornFrom];
  if (results.every(Boolean)) {
    // Exactly on the limit, and the notice gives no birth dates to settle it.
    if (on && !a.bornFrom && !a.notCompleted && dob === yearsBefore(on, total)) {
      return [row("age", MAYBE, tr`You turn exactly ${total} on ${niceDate(on)}. The notice does not say if that day counts, so please ask.`, src.age)];
    }
    rows.push(row("age", YES, max == null
      ? (a.bornTo ? tr`Your birth date is within ${niceDate(a.bornFrom)} to ${niceDate(a.bornTo)}.` : tr`Your birth date is on or after ${niceDate(a.bornFrom)}.`)
      : `${mine}${tr(". ")}${a.min && minOn === on ? tr`The limit is ${a.min} to ${total}${why}.` : a.notCompleted ? tr`The limit is below ${total}${why}.` : tr`The limit is up to ${total}${why}.`}${a.min && minOn !== on ? ` ${tr`You are also at least ${a.min} on ${niceDate(minOn)}.`}` : ""}`, src.age));
    if (r.years && !dobWithin(dob, first, on, max) && src.relax) rows.push(row("relax", YES, tr("You qualify on age because of a relaxation."), src.relax));
    return rows;
  }
  if (results.some(Boolean)) return [row("age", MAYBE, tr`${mine}, close to the limit of ${total}. ${a.doubt}`, src.age)];
  if (max == null) return [row("age", NO, tr`Too old: you must be born on or after ${niceDate(a.bornFrom)}.`, src.age)];

  const over = daysBetween(dob, first(on, max, capped(r.years)));
  const tooOld = tr`Too old: the limit is ${total}${why}. ${mine}.${suffix}`;
  if (a.altExtra && dob >= first(on, max, capped(r.years) + a.altExtra)) return [row("age", MAYBE, tr`${mine}, over the usual limit of ${total}. ${a.doubt}`, src.age)];
  if (a.altMax && dob >= yearsBefore(on, a.altMax + capped(r.years))) return [row("age", MAYBE, `${mine}. ${a.doubt}`, src.age)];
  if (r.maybeYears && dob >= first(on, max, capped(r.years + r.maybeYears)))
    return [row("age", MAYBE, tr`${mine}, over the limit of ${total}. The notice does not say clearly how the disability relaxation applies to you, and it could be enough. Please ask.`, src.relax || src.age)];
  const esmHere = profile.esm && !(relax.esm?.stateOnly && outsider);
  if (esmHere && relax.esm?.type === "nolimit") return [row("age", YES, tr`${mine}. There is no upper age limit for ex-servicemen.`, src.relax || src.age)];
  if (esmHere && relax.esm?.type === "service") {
    const cap = relax.esm.cap || relax.cap;
    if (!cap || dob >= yearsBefore(on, cap))
      return [row("age", MAYBE, tr`${mine}. Ex-servicemen can take off their years of service, and the result may be up to ${relax.esm.plus} years over the limit of ${total}. Check with your service length.`, src.relax || src.age)];
  } else if (esmHere && !relax.esm && !relax.none) {
    return [row("age", MAYBE, tr`${mine}, over the limit of ${total}. The part of the notice we read gives no figure for ex-servicemen, so please ask.`, src.relax || src.age)];
  }
  if (relax.unclear) {
    // "As per government rules", with no figure. Beyond these usual maximums we say no.
    const cat = r.years || (["SC", "ST", "OBC"].includes(profile.category) && relax[profile.category] == null ? 5 : 0);
    const guess = cat + (profile.pwbd ? 10 : 0) + (relax.unclearWomen && profile.gender === "F" ? 5 : 0) + (relax.unclearWomen && profile.category === "EWS" ? 5 : 0);
    if (guess && dob >= first(on, max, guess))
      return [row("age", MAYBE, tr`${mine}, over the general limit of ${total}. The notice promises a relaxation “as per rules” but gives no figure, so please ask.`, src.relax || src.age)];
  }
  const widow = profile.gender === "F" && relax.widow ? ` ${relax.widow}` : "";
  return [{ ...row("age", NO, tooOld + widow, src.age), over, near: over <= 5 * 366 }];
}
const dobWithin = (dob, first, on, max) => !on || max == null || dob >= first(on, max, 0);

const LISTS = { iti: TRADES, diploma: DIPLOMAS, degree: DEGREES, pg: PGS, 12: STREAMS12 };
const has = (value, fields, maybe) => {
  if (!value || value === "none") return NO;
  if (fields === "any" || !fields || fields.includes(value)) return YES;
  if (value === "other" || value.endsWith("-other") || maybe?.includes(value)) return MAYBE;
  return NO;
};

function checkEducation(profile, edu, excludes, src) {
  if (!edu) return { rows: [], needs: [], checks: [] };
  const q = profile.quals;
  for (const ex of [excludes, edu.excludes].filter(Boolean)) {
    const hit = ["degree", "diploma", "pg"].find((k) => ex[k] && q[k] && (ex[k] === "any" || ex[k].includes(q[k])));
    if (hit) return { rows: [row("education", NO, ex.text, src.excludes || src.edu)], needs: [], checks: [] };
  }
  const rank = { [YES]: 2, [MAYBE]: 1, [NO]: 0 };
  let best = null;
  for (const alt of edu.anyOf) {
    let state = alt.need === "none" ? YES : alt.need === "8" ? (q.class10 ? YES : MAYBE) : alt.need === "10" ? (q.class10 ? YES : NO) : has(q[alt.need === "12" ? "class12" : alt.need], alt.fields, alt.maybe);
    if (state !== NO && alt.degreeFields) {
      const d = has(q.degree, alt.degreeFields);
      state = d === NO ? NO : d === MAYBE ? MAYBE : state;
    }
    const score = rank[state] * 10 - (alt.needs?.length || 0);
    if (!best || score > best.score) best = { alt, state, score };
  }
  const { alt, state } = best;
  const key = alt.need === "12" ? "class12" : alt.need;
  const mine = alt.need === "none" ? "" : alt.need === "8" ? tr("below 10th") : alt.need === "10" ? tr("10th pass") : labelOf(LISTS[alt.need], q[key]);
  const by = edu.by ? ` ${tr`You must have passed by ${niceDate(edu.by)}.`}` : "";
  const text = state === YES ? tr`Your education fits: ${edu.text}.${by}`
    : state === MAYBE ? tr`Needs: ${edu.text}. Your “${mine}” may or may not be accepted, so please check the exact subjects.`.replace("..", ".")
    : tr`Needs: ${edu.text}.`.replace("..", ".");
  return { rows: [row("education", state, text, src.edu)], needs: state === NO ? [] : alt.needs || [], checks: state === NO ? [] : alt.checks || [] };
}

/** Checks one post for one person. */
export function evaluatePost(profile, job, post) {
  const src = { ...job.src, ...post.src };
  const relax = post.relax || job.relax || {};
  const rows = [];

  const gender = post.gender || job.gender;
  if (gender && !gender.includes(profile.gender)) {
    rows.push(row("gender", profile.gender === "T" ? MAYBE : NO, tr(gender[0] === "F" ? "Only women can apply for this post." : "Only men can apply for this post."), src.gender));
  }
  if ((post.pwbdOnly || job.pwbdOnly) && !profile.pwbd) rows.push(row("disability", NO, tr("Only people with a benchmark disability (40% or more) can apply."), src.pwbd));
  if (post.noPwBD && profile.pwbd) rows.push(row("disability", NO, tr("The notice says people with benchmark disabilities cannot apply for this post."), src.pwbd));
  else if (job.pwbdNote && profile.pwbd) rows.push(row("disability", MAYBE, job.pwbdNote, src.relax));

  const dom = post.domicile || job.domicile;
  if (dom && !dom.states.includes(profile.state)) rows.push(row("domicile", dom.mode === "required" ? NO : MAYBE, dom.text, src.domicile));
  else if (dom) rows.push(row("domicile", YES, tr`Your state fits: ${labelOf(STATES, profile.state)}.`, src.domicile));

  const seats = post.seats;
  if (seats && !seats.UR && !seats[effective(profile, relax).category]) {
    const open = CATEGORIES.map(([k]) => k).filter((k) => seats[k]).map(catName).join(", ");
    rows.push(row("category", NO, tr`Every seat here is reserved for: ${open}.`, src.seats));
  }

  if (post.reservedFor === "esm" && !profile.esm) rows.push(row("category", MAYBE, tr("The only seat is reserved for an ex-serviceman. Others may be considered only if none is found, so please ask."), src.seats));
  if (post.reservedFor === "pwbd" && !profile.pwbd) rows.push(row("category", MAYBE, tr("The only seat is reserved for a person with a disability. Others may be considered only if none is found, so please ask."), src.seats));

  rows.push(...checkAge(profile, post.age || job.age, relax, seats, src));
  const edu = checkEducation(profile, post.edu || job.edu, job.excludesAll, src);
  rows.push(...edu.rows);

  // Things the form does not ask. "needs" are demanding, so they make the answer "please confirm".
  const needs = [...(job.needs || []), ...(post.needs || []), ...edu.needs];
  const checks = [...(job.checks || []), ...(post.checks || []), ...edu.checks];
  const lang = post.language || job.language;
  if (lang) (lang.states.includes(profile.state) ? checks : needs).push(lang.text);
  needs.forEach((t) => rows.push(row("extra", MAYBE, t, src.extra)));

  const verdict = rows.some((r) => r.state === NO) ? "not_eligible" : rows.some((r) => r.state === MAYBE) ? "confirm" : "eligible";
  return { post, verdict, reasons: rows, checks, misses: rows.filter((r) => r.state === NO) };
}

const ORDER = { eligible: 0, confirm: 1, not_eligible: 2 };

/** Checks one recruitment. Its verdict is the best verdict among its posts. */
export function evaluateJob(profile, job, today) {
  const status = statusOn(job, today);
  const posts = job.posts.map((p) => evaluatePost(profile, job, p))
    .map((r) => (job.dateDoubt && r.verdict !== "not_eligible"
      ? { ...r, verdict: "confirm", reasons: [...r.reasons, row("dates", MAYBE, job.dateDoubt, job.src.dates)] } : r))
    .sort((a, b) => ORDER[a.verdict] - ORDER[b.verdict] || a.misses.length - b.misses.length || nearness(a) - nearness(b));
  const verdict = status === "open" ? posts[0].verdict : status;
  const near = verdict === "not_eligible" && posts[0].misses.length === 1 && isNear(posts[0]);
  const notes = [...(job.notes || [])];
  if (job.outsiderNote && profile.state !== job.outsiderNote.state) notes.push(job.outsiderNote.text);
  return { job, status, verdict, near, posts, notes, daysLeft: daysBetween(today, job.closes) };
}
// A near miss fails one rule only: age by up to 5 years, or category, gender, state or disability.
// Failing on education alone is common and rarely "near", so those go in the last list.
const isNear = (r) => (r.misses[0].rule === "age" ? !!r.misses[0].near : r.misses[0].rule !== "education");
const nearness = (r) => {
  const m = r.misses[0];
  return !m ? 0 : m.rule === "education" ? 1e6 : m.rule === "age" ? (m.near ? 0 : 1e5) + (m.over || 0) : 1e3;
};

/** Everything the page shows, for one person on one day. */
export function matchAll(profile, jobs, today) {
  const all = jobs.map((j) => evaluateJob(profile, j, today));
  const soonest = (a, b) => a.job.closes.localeCompare(b.job.closes);
  const pick = (f) => all.filter(f).sort(soonest);
  return {
    eligible: pick((r) => r.verdict === "eligible"),
    confirm: pick((r) => r.verdict === "confirm"),
    near: pick((r) => r.verdict === "not_eligible" && r.near),
    others: pick((r) => r.verdict === "not_eligible" && !r.near),
    closed: pick((r) => r.status === "closed"),
    upcoming: pick((r) => r.status === "upcoming"),
  };
}

/** The share line. It takes only a number, so it cannot leak answers. */
export function shareText(count) {
  return count === 1 ? tr("I qualify for 1 open government job or apprenticeship. Check yours in a minute:")
    : tr`I qualify for ${count} open government jobs and apprenticeships. Check yours in a minute:`;
}

/** Turns the form answers into the profile the engine reads. */
export function buildProfile(f) {
  const up = { below10: 0, 10: 1, 12: 2, iti: 2, diploma: 2, degree: 3, pg: 4 }[f.level];
  const stream = f.stream && f.stream !== "none" ? f.stream : null;
  return {
    dob: f.dob, category: f.category, gender: f.gender, state: f.state, pwbd: !!f.pwbd, esm: !!f.esm,
    quals: {
      class10: up >= 1,
      class12: up >= 2 ? stream : null,
      iti: f.level === "iti" || (up >= 2 && f.hasIti) ? f.iti || null : null,
      diploma: f.level === "diploma" || (up >= 3 && f.hasDiploma) ? f.diploma || null : null,
      degree: up >= 3 ? f.degree || null : null,
      pg: up >= 4 ? f.pg || null : null,
    },
  };
}

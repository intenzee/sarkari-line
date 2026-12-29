// Turns an official web page into a list of notices. Pure functions, no network.
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", zwnj: "", zwj: "", bull: "•", hellip: "…" };
const two = (n) => String(n).padStart(2, "0");

export const decode = (s) => s
  .replace(/&#x([0-9a-f]+);?/gi, (_, h) => safeChar(parseInt(h, 16)))
  .replace(/&#(\d+);?/g, (_, d) => safeChar(+d))
  .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m);
const safeChar = (n) => (n > 31 && n < 0x110000 && !(n >= 0xd800 && n < 0xe000) ? String.fromCodePoint(n) : " ");
export const textOf = (html) => decode(html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<!--[\s\S]*?-->/g, " ").replace(/<[^>]*>/g, " ")).replace(/[\u200b-\u200f\ufeff]/g, "").replace(/\s+/g, " ").trim();

function iso(y, m, d) {
  y = +y; m = +m; d = +d;
  if (y < 2015 || y > 2035 || m < 1 || m > 12 || d < 1 || d > new Date(Date.UTC(y, m, 0)).getUTCDate()) return null;
  return `${y}-${two(m)}-${two(d)}`;
}
/** Every date written in a piece of text (Indian order: day first). */
export function datesIn(text) {
  const out = [], add = (x) => x && out.push(x);
  for (const m of text.matchAll(/(?<!\d)(\d{1,2})\s?[-./–]\s?(\d{1,2})\s?[-./–]\s?(20\d\d)(?!\d)/g)) add(iso(m[3], m[2], m[1]));
  for (const m of text.matchAll(/(?<!\d)(20\d\d)-(\d\d)-(\d\d)(?!\d)/g)) add(iso(m[1], m[2], m[3]));
  for (const m of text.matchAll(/(?<!\d)(\d{1,2})(?:st|nd|rd|th)?[\s,./-]*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s,./-]*(20\d\d)/gi)) add(iso(m[3], MON[m[2].toLowerCase()], m[1]));
  for (const m of text.matchAll(/(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(20\d\d)/gi)) add(iso(m[3], MON[m[1].toLowerCase()], m[2]));
  return out;
}
/** A date hidden in a file name. */
export function dateInUrl(url) {
  const out = [];
  let u; try { u = decodeURIComponent(url); } catch { u = url; }
  for (const m of u.matchAll(/(?<!\d)(\d\d)[-_.]?(\d\d)[-_.]?(202\d)(?!\d{3})/g)) { const x = iso(m[3], m[2], m[1]); if (x) out.push(x); }
  for (const m of u.matchAll(/(?<!\d)(202\d)[-_/]?(\d\d)[-_/]?(\d\d)/g)) { const x = iso(m[1], m[2], m[3]); if (x) out.push(x); }
  return out;
}

/** Upload folders such as /2026/12/ give only a month. */
const monthInUrl = (u) => { const m = /\/(202\d)\/(\d\d)\//.exec(u); return m && iso(m[1], m[2], 1); };

const RULES = [
  ["key", /answer[\s-]*keys?|key[\s-]*answers?|response sheet|objection|provisional key|final key|उत्तर[\s-]*(कुंजी|कुँजी|कुंजि|माला)|आपत्ति|ఆన్సర్ కీ|ಕೀ ಉತ್ತರ/i],
  ["admit", /admit[\s-]*card|hall[\s-]*ticket|call[\s-]*letter|e-?admit|city intimation|(advance )?intimation of (examination )?city|exam(ination)? city|प्रवेश[\s-]*पत्र|ਐਡਮਿਟ ਕਾਰਡ/i],
  ["result", /\bresults?\b|release of marks|merit list|cut[\s-]*off|marks? (obtained|of|list)|roll no\.? wise marks|wise marks|recommend(ation|ed) for appointment|eligible and (in|non-?)eligible|score ?cards?|select(ed|ion)?[\s-]*list|shortlist|short[\s-]list|qualified candidates|list of (the )?(provisionally )?(selected|qualified|successful|eligible)|recommended candidates|final selection|allotment result|waiting list|परिणाम|चयन सूची|मेरिट|प्रावीण्य|चयनित|निकाल|પરિણામ/i],
  ["exam", /document verification|personality test|physical (standard|efficiency|endurance)|\bP[ES]T\b|skill test|typing test|\bscribe\b|e-?dossiers?|\binterview\b|date extended|date of (the )?(exam|interview|test)/i],
  ["exam", /exam(ination)? form\b/i],
  ["job", /recruit|vacanc|advertisement|\badvt\b|\badv\.? ?no|walk[\s-]*in|apprentice|applications? (are )?invited|inviting applications?|engagement of|posts? of\b|filling up|भर्ती|विज्ञापन|रिक्त|नियुक्ति|ਭਰਤੀ|ಭರ್ತಿ|ભરતી|भरती|নিয়োগ/i],
  ["exam", /time[\s-]*table|date[\s-]*sheet|exam(ination)?s?\b.*\b(schedule|date|dates|programme|program|calendar|postpone|reschedul|routine)|(schedule|date|dates|programme|calendar|routine|postponement|rescheduling)\b.*\b(exam|test|interview|counsell|typing|dv\b|document verification|physical)|interview schedule|परीक्षा.*(कार्यक्रम|तिथि|समय|कैलेण्डर|कैलेंडर)|समय[\s-]*सारणी|कार्यक्रम.*परीक्षा|वेळापत्रक|exam(ination)? (form|centre|center|notice)|परीक्षा/i],
  ["admission", /admission|counsell|entrance|prospectus|\bph\.?\s?d|enrol|registration (for|of|open|form)|seat allot|प्रवेश|नामांकन|spot round/i],
  ["syllabus", /syllabus|scheme of exam|exam(ination)? pattern|question papers?|पाठ्यक्रम/i],
];
const JUNK = /viva[\s-]*voce.*(ph\.?\s?d|scholar)|ph\.?\s?d\.?.{0,12}viva|tender|quotation|\bbids?\b|procure|auction|holiday|right to information|\brti\b|annual report|newsletter|minutes of|seniority|gradation|transfer (order|policy)|\baccessibility|privacy|disclaimer|sitemap|copyright|feedback|contact us|convocation|seminar|workshop|conference|webinar|yoga|sports? meet|anti[\s-]?ragging|scholarship portal|charter|terms (and|&) conditions|^(controller|office|department|centre|center|board) (of|for|&)|^about |act,? rules|निविदा|साक्षरता|e-?mail|helpdesk|grievance redress|password|\{\{|dashboard|purchase|supply of|refund of fee|submission of list of candidates|drought|\bGST\b/i;
const GENERIC = /^(click here|view|new|detailed|download|read more|details?|pdf|open|link|here|new|more|notification|english|hindi|notice|apply( online)?|advertisement|corrigendum|result|admit card|हिंदी|हिन्दी|देखें|डाउनलोड|[\d.\s\-/()kmb]+|view\/download|view details?|file|attachment)([\s.:()\-–>»]|here|to|view|download|pdf|the|file|\d|[km]b)*$/i;

export function kindOf(title) {
  for (const [k, re] of RULES) if (re.test(title)) return k;
  return null;
}

const D = String.raw`(?:\d{1,2}[-./ ]\d{1,2}[-./ ]20\d\d|20\d\d-\d\d-\d\d|\d{1,2} (?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*,?(?: 20\d\d)?|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* \d{1,2},? 20\d\d)`;
const LEAD = new RegExp(`^(?:\\d{1,4}\\s+(?=\\D)|${D}[\\s:|–-]*)+`, "i"), TAIL = new RegExp(`[\\s\\-–|(]*(?:(?:calendar_today|download|uploaded on|published on|posted on|dated?:?)\\s*)*${D}[\\s).]*$`, "i");
const clean = (t) => { const c = tidy(t), x = tidy(c.replace(LEAD, "")).replace(TAIL, ""); return tidy(x.length >= 15 ? x : c); };
const tidy = (t) => t.replace(/[\s-]*(pdf )?size\s*:?\s*[\d.]*\s*([km]b)?[\s.]*$/i, "").replace(/[.\s]*click here to see (the )?attachments?\s*$/i, "").replace(/\[\s*notice\s*\]\s*$/i, "").replace(/\b(important)(\s+important)+\b/gi, "$1").replace(/\(\s*(opens in (a )?new (tab|window)|pdf[^)]*|[\d.]+ ?[km]b[^)]*)\)/gi, " ").replace(/\[\s*(pdf|news)[^\]]*\]/gi, " ")
  .replace(/\b(open_in_new|chevron_right|notifications_active|file_download|arrow_forward|picture_as_pdf|calendar_today|file_present)\b/g, " ")
  .replace(/^(cli?c?i?k here|click here) (to|for) (view|download|downlaod)[^a-z]*(downlaod|download)?\s*(the )?/i, "").replace(/^\s*(\d{1,3}[.)]\s+|new[!:]*\s+|»|•|→|➢|►|[-–|:•*]+\s*)+/i, "").replace(/\s*(new!*|view your marks|नई|नया|डाउनलोड करें|- uploaded on [\d.\-/]+|click here( to (view|download))?|read more|download|view|\|)\s*$/i, "").replace(/\s+/g, " ").trim();

/** Some pages repeat the title twice in one link. */
export const once = (t) => { const w = t.split(" "), half = t.slice(0, 40); const i = half.length > 24 ? t.indexOf(half, 20) : -1; return i > 0 && w.length > 6 ? t.slice(0, i).trim() : t; };

/** The table row or list item a link sits in, which often holds the date. */
function rowAround(html, start, end) {
  const from = Math.max(0, start - 1500), before = html.slice(from, start), after = html.slice(end, end + 1500);
  let best = null;
  for (const tag of ["tr", "li", "article"]) {
    const a = Math.max(before.lastIndexOf(`<${tag}>`), before.lastIndexOf(`<${tag} `));
    const close = before.lastIndexOf(`</${tag}>`), b = after.indexOf(`</${tag}>`);
    if (a > close && b >= 0 && (!best || a > best.a)) best = { a, b };
  }
  return best ? textOf(html.slice(from + best.a, end + best.b)) : "";
}

/**
 * Reads notices from one page.
 * Keeps links that look like a job, exam, admit card, result, answer key, admission or syllabus notice,
 * and that are dated within `days`, or name the current or next year.
 */
export function parsePage(html, source, today, { days = 150, cap = 60 } = {}) {
  const oldest = new Date(Date.parse(today) - days * 864e5).toISOString().slice(0, 10);
  const year = +today.slice(0, 4), years = new RegExp(`(?<!\\d)(${year + 1}|${year}|${year}-${String(year + 1).slice(2)})(?!\\d)`);
  const seen = new Set(), out = [];
  const lower = html.replace(/<(\/?)(TR|LI|ARTICLE|A)\b/g, (m) => m.toLowerCase());
  for (const m of lower.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    const href = /href\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(m[1]);
    const raw = href && decode(href[2] ?? href[3] ?? href[4] ?? "").trim();
    if (!raw || /^(#|javascript|mailto|tel)/i.test(raw)) continue;
    let url; try { url = new URL(raw.replace(/\\/g, "/"), source.url); } catch { continue; }
    if (!/^https?:$/.test(url.protocol)) continue;
    const row = rowAround(lower, m.index, m.index + m[0].length);
    let title = clean(textOf(m[2]));
    if ((title.length < 15 || GENERIC.test(title)) && row.length < 420) title = clean(row);
    if (title.length < 15 || JUNK.test(title) || GENERIC.test(title)) continue;
    const kind = kindOf(title);
    if (!kind || (title.length < 28 && !/\d{4}/.test(title))) continue;
    const past = (l) => l.filter((d) => d <= today).sort().pop();
    const inRow = row.length < 700 ? past(datesIn(row.replace(title, " "))) : null;
    const exact = inRow || past(dateInUrl(url.href)) || past(datesIn(title)) || null;
    const month = exact ? null : monthInUrl(url.href), date = exact || (month && month <= today ? month : null);
    if (date ? date < oldest : !years.test(title)) continue;
    if (!date && /20(1\d|2[0-5])/.test(title) && !years.test(title)) continue;
    const key = url.href + "|" + title.toLowerCase().slice(0, 80);
    if (seen.has(key) || seen.has(title.toLowerCase())) continue;
    seen.add(key).add(title.toLowerCase());
    title = once(title);
    out.push({ t: title.length > 260 ? title.slice(0, 257).replace(/\s+\S*$/, "") + "…" : title, u: url.href, k: kind, ...(date ? { d: date } : {}), ...(date && !exact ? { m: 1 } : {}), s: source.id });
  }
  return out.sort((a, b) => (b.d || "").localeCompare(a.d || "")).slice(0, cap);
}

/** SSC publishes its notice board as JSON. */
export function parseSsc(json, source, today, { days = 150 } = {}) {
  const oldest = new Date(Date.parse(today) - days * 864e5).toISOString().slice(0, 10);
  return (json.data || []).filter((r) => r.headline && r.attachments?.[0]?.path).map((r) => {
    const t = textOf(r.headline), d = r.createdAt.slice(0, 10);
    return { t, u: "https://ssc.gov.in/api/attachment/" + encodeURI(r.attachments[0].path.replace(/\\/g, "/")), k: kindOf(t) || "exam", d, s: source.id };
  }).filter((r) => r.d >= oldest && r.d <= today && r.t.length > 10);
}

// Notices about ration shops, land and the like sit in the same table on district websites, and are not jobs.
const NOT_JOBS = /dealer|ration shop|fair price|\bPDS\b|licen[cs]e(s|d)? (for|of) |land acquisition|\blease\b|e-?auction|दुकान|अनुज्ञप्ति|रास्त भाव|ni(v|w)ida|voluntary retirement|office order|randomi[sz]ation|expression of interest|empanelment of (agenc|vendor|firm)/i;
// Steps after the form is closed: lists of candidates, orders and document checks.
const AFTER = /\b(list|status) of\b.*\b(candidates?|applica(nts?|tions?))|\b(in)?eligible (and .{0,20})?(candidates?|applicants?)|(rejected|accepted|defective) applica|received after|(selection|appointment) order|appointment of candidate|score ?sheet|attestation|antecedent|(selected|successful) candidates|wait(ing)? list|cancel+ation|यादी|सूची/i;
/**
 * District offices and district courts share one government website system. Its recruitment page is a table:
 * title, description, start date, end date, files. The end date is how long the notice stays on that page, which is not always the last day to apply.
 */
export function parseTable(html, source, today, { days = 150, cap = 40 } = {}) {
  const oldest = new Date(Date.parse(today) - days * 864e5).toISOString().slice(0, 10), out = [], seen = new Set();
  const body = /<tbody[\s\S]*?<\/tbody>/i.exec(html)?.[0] || "";
  for (const [row] of body.matchAll(/<tr[\s>][\s\S]*?<\/tr>/gi)) {
    const cells = [...row.matchAll(/<td[\s>][\s\S]*?<\/td>/gi)].map((m) => m[0]);
    if (cells.length < 5) continue;
    const name = tidy(textOf(cells[0])), more = tidy(textOf(cells[1])), [d] = datesIn(textOf(cells[2])), [e] = datesIn(textOf(cells[3]));
    if (!d || d > today || d < oldest || !e || e < today) continue;
    const same = more.toLowerCase().startsWith(name.toLowerCase().slice(0, 40)), both = same ? (more.length > name.length ? more : name) : kindOf(name) && name.length > 40 ? name : tidy(`${name.replace(/[.:\s]+$/, "")}: ${more}`).replace(/:\s*$/, "");
    if (both.length < 15 || GENERIC.test(both) || JUNK.test(both) || NOT_JOBS.test(both)) continue;
    const href = /href\s*=\s*["']([^"']+)["']/i.exec(cells[4]) || /href\s*=\s*["']([^"']+)["']/i.exec(row);
    let url; try { url = new URL(decode(href?.[1] || source.url).trim(), source.url); } catch { url = new URL(source.url); }
    if (!/^https?:$/.test(url.protocol)) url = new URL(source.url);
    const key = url.href + both.toLowerCase().slice(0, 60);
    if (seen.has(key)) continue; seen.add(key);
    out.push({ t: both.length > 260 ? both.slice(0, 257).replace(/\s+\S*$/, "") + "…" : both, u: url.href, k: ((k) => (k === "job" && AFTER.test(both) ? "result" : k))(kindOf(both) || "job"), d, e, s: source.id });
  }
  return out.sort((a, b) => b.d.localeCompare(a.d)).slice(0, cap);
}

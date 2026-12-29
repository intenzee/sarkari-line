// Search and filters. Pure functions, no page access.
const norm = (s) => String(s || "").toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
// What people type, and how official titles write it.
const SAME = [["hall ticket", "admit card", "call letter", "एडमिट कार्ड", "प्रवेश पत्र"], ["answer key", "उत्तर कुंजी", "आंसर की"], ["govt", "government", "सरकारी"],
  ["10th", "matric", "matriculation", "sslc", "10वीं"], ["12th", "intermediate", "hsc", "12वीं"], ["constable", "police", "पुलिस", "सिपाही", "कांस्टेबल", "आरक्षी"],
  ["je", "junior engineer", "जूनियर इंजीनियर", "कनिष्ठ अभियंता"], ["engineer", "इंजीनियर", "अभियंता"], ["steno", "stenographer", "स्टेनोग्राफर", "आशुलिपिक"], ["mts", "multi tasking"],
  ["university", "vishwavidyalaya", "विश्वविद्यालय", "यूनिवर्सिटी"], ["bharti", "recruitment", "भर्ती"], ["result", "परिणाम", "रिजल्ट"], ["railway", "रेलवे", "रेल"], ["bank", "बैंक"],
  ["teacher", "शिक्षक", "टीचर", "अध्यापक"], ["clerk", "क्लर्क", "लिपिक"], ["apprentice", "अप्रेंटिस"], ["driver", "ड्राइवर", "चालक"], ["nurse", "nursing", "नर्स", "नर्सिंग"],
  ["exam", "examination", "परीक्षा"], ["syllabus", "सिलेबस", "पाठ्यक्रम"], ["admission", "प्रवेश", "एडमिशन"], ["job", "jobs", "नौकरी", "नौकरियाँ"], ["court", "कोर्ट", "न्यायालय"], ["forest", "वन"]];
/** Breaks a query into groups. A text matches when every group has at least one of its words. */
export function parseQuery(q) {
  let s = ` ${norm(q)} `; const groups = [];
  for (const set of SAME) for (const w of set) if (s.includes(` ${w} `)) { groups.push([w, ...set.filter((x) => x !== w)]); s = s.replace(` ${w} `, " "); break; }
  return [...groups, ...s.trim().split(/\s+/).filter(Boolean).map((w) => [w])];
}
/** 0 = no match. Higher = better. */
export function score(text, groups) {
  const t = ` ${norm(text)} `; let n = 0;
  for (const g of groups) {
    const best = Math.max(...g.map((w, i) => (t.includes(` ${w} `) ? 4 : t.includes(` ${w}`) ? 3 : w.length > 3 && t.includes(w) ? 1 : 0) - (i ? 0.5 : 0)));
    if (best <= 0) return 0;
    n += best;
  }
  return n;
}
export function searchList(list, q, textOf) {
  const g = parseQuery(q);
  if (!g.length) return list;
  return list.map((x) => [score(textOf(x), g), x]).filter(([s]) => s > 0).sort((a, b) => b[0] - a[0] || String(b[1].d || "").localeCompare(a[1].d || "")).map(([, x]) => x);
}
export function filterNotices(list, sites, { state = "", group = "", site = "", today = "" } = {}) {
  return list.filter((n) => { if (n.e && n.e < today) return false; const s = sites[n.s] || {}; return (!state || s.state === state) && (!group || s.group === group) && (!site || n.s === site); });
}

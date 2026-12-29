// The maths behind the tools page. Pure functions, no page access.
import { ageOn, isValidDate } from "./engine.js";

export const ageBetween = (dob, on) => (isValidDate(dob) && isValidDate(on) && dob <= on ? ageOn(dob, on) : null);

export function examScore({ right, wrong, mark, cut }) {
  if (![right, wrong, mark, cut].every((n) => Number.isFinite(n) && n >= 0)) return null;
  return Math.round((right * mark - wrong * cut) * 100) / 100;
}
export const percent = (got, total) => (Number.isFinite(got) && total > 0 && got >= 0 && got <= total ? Math.round((got / total) * 10000) / 100 : null);
export const fromCgpa = (cgpa, times) => (cgpa >= 0 && cgpa <= 10 && times > 0 ? Math.round(cgpa * times * 100) / 100 : null);

/** Typing result. A word is five key strokes. Letters are compared word by word, so one extra letter does not spoil the rest. */
export function typingResult(target, typed, seconds) {
  const want = [...target.normalize("NFC")].join("").split(/\s+/), got = typed.normalize("NFC").trim().split(/\s+/).filter(Boolean);
  const strokes = [...typed.trim()].length; let wrong = 0;
  got.forEach((w, i) => { if (w !== want[i]) wrong++; });
  const minutes = seconds / 60, gross = minutes > 0 ? strokes / 5 / minutes : 0;
  return { words: got.length, wrong, gross: Math.round(gross), net: Math.max(0, Math.round(gross - (minutes > 0 ? wrong / minutes : 0))), accuracy: got.length ? Math.round(((got.length - wrong) / got.length) * 100) : 0 };
}

const icsText = (s) => String(s).replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");
const fold = (l) => { const out = []; let s = l; while (new TextEncoder().encode(s).length > 73) { let n = 73; while (new TextEncoder().encode([...s].slice(0, n).join("")).length > 73) n--; const c = [...s]; out.push(c.slice(0, n).join("")); s = " " + c.slice(n).join(""); } return [...out, s].join("\r\n"); };
/** A calendar file with one all-day entry per date, and reminders 3 days and 1 day before. */
export function calendarFile(events, stamp) {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Sarkari Line//Dates//EN"];
  for (const e of events) {
    const d = e.date.replace(/-/g, "");
    lines.push("BEGIN:VEVENT", `UID:${e.id}@sarkari-line`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d}`, `SUMMARY:${icsText(e.title)}`, ...(e.note ? [`DESCRIPTION:${icsText(e.note)}`] : []),
      ...["-P3D", "-P1D"].flatMap((t) => ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsText(e.title)}`, `TRIGGER:${t}`, "END:VALARM"]), "END:VEVENT");
  }
  return [...lines, "END:VCALENDAR"].map(fold).join("\r\n") + "\r\n";
}

/** Files a person may keep on the device. Anything a browser could run, such as HTML or SVG, is left out. */
export const FILE_TYPES = { pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", doc: "application/msword", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" };
export const FILE_LIMIT = 10 * 1024 * 1024;
export const fileType = (name) => FILE_TYPES[/\.([a-z]+)$/i.exec(name)?.[1].toLowerCase()] || "";
export const sizeText = (bytes) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

/** Finds the best JPEG quality that stays under a size limit. `encode(q)` returns the size in bytes. */
export async function bestQuality(encode, maxBytes) {
  if ((await encode(0.95)) <= maxBytes) return 0.95;
  let lo = 0.05, hi = 0.95;
  if ((await encode(lo)) > maxBytes) return null;
  for (let i = 0; i < 7; i++) { const mid = (lo + hi) / 2; if ((await encode(mid)) <= maxBytes) lo = mid; else hi = mid; }
  return lo;
}

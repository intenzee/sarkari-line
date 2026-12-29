// My jobs: new matches, alerts, saved jobs and papers. Everything stays in this browser.
import { $, $$, answers, download, leftText, saved, stamp, ticks, today, watching } from "./common.js";
import { niceDate } from "./engine.js";
import { count, esc, safeUrl } from "./render.js";
import { FILE_LIMIT, calendarFile, fileType, sizeText } from "./tools-core.js";
import { recent } from "./alerts-core.js";
import { files } from "./db.js";
import { hasAnswers, look, mirror, read, state, turnOff, turnOn, forget } from "./watch.js";
import { tr, trAll } from "./i18n.js";

const STEPS = trAll(["Saved", "Applied", "Admit card", "Exam", "Result"]), box = $("#saved");
const href = (j) => (/^job\/[a-z0-9-]+\.html$/.test(j.u) ? j.u : safeUrl(j.u));
function draw() {
  const list = Object.values(saved.get()).sort((a, b) => a.c.localeCompare(b.c)), now = today();
  $("#savedtools").hidden = !list.some((j) => j.step === 0 && j.c >= now);
  if (!list.length) { box.innerHTML = `<p>${tr("You have not saved any jobs yet. Press “Save” on a job to keep it here.")}</p><p><a class="go" href="jobs.html">${tr("See open jobs")}</a></p>`; return; }
  box.innerHTML = `<p class="found">${count(list.length, "saved job")}</p><ul class="track">${list.map((j) => `<li data-id="${esc(j.id)}"><h3><a href="${esc(href(j))}">${esc(j.t)}</a></h3><p class="org">${esc(j.o)}</p><p class="when"><strong>${tr`Last date ${niceDate(j.c)}`}</strong><span>${leftText(j.c, now)}</span></p>
<fieldset><legend>${tr("Where are you now?")}</legend><div class="steps">${STEPS.map((s, i) => `<label class="${i <= j.step ? "done" : ""}"><input type="radio" name="s-${esc(j.id)}" value="${i}"${i === j.step ? " checked" : ""}><span>${s}</span></label>`).join("")}</div></fieldset>
<button type="button" class="remove">${tr("Remove")}</button></li>`).join("")}</ul>`;
}
box.addEventListener("change", (e) => {
  const li = e.target.closest("li"), s = saved.get(), id = li?.dataset.id;
  if (!s[id]) return;
  s[id].step = +e.target.value; saved.set(s); mirror(); draw();
  $$("#saved li").find((x) => x.dataset.id === id)?.querySelector("input:checked")?.focus();
});
box.addEventListener("click", (e) => {
  if (!e.target.closest(".remove")) return;
  const s = saved.get(); delete s[e.target.closest("li").dataset.id]; saved.set(s); mirror(); draw();
});
$("#allics").addEventListener("click", () => {
  const now = today(), list = Object.values(saved.get()).filter((j) => j.step === 0 && j.c >= now);
  download("last-dates.ics", new Blob([calendarFile(list.map((j) => ({ id: j.id, date: j.c, title: tr`Last date: ${j.t}`, note: j.o })), stamp())], { type: "text/calendar" }));
});
draw();

// ---------- new for you ----------
async function news() {
  const at = $("#news");
  if (!hasAnswers()) { at.innerHTML = `<p>${tr("Tell us your age, education, category and state once. New jobs that fit you will then show here.")}</p><p><a class="go" href="check.html">${tr("Check my jobs")}</a></p>`; return; }
  try {
    const { fits, memory } = await look({ need: true }), list = recent(memory, fits, today());
    const all = `<p><a href="check.html">${tr`See all ${count(fits.length, "job")} that fit or may fit you`}</a></p>`;
    at.innerHTML = list.length ? `<ul class="jobs">${list.map((f) => `<li><h3 class="title"><a href="job/${esc(f.id)}.html">${esc(f.title)}</a></h3><p class="org">${esc(f.org)}</p><p class="meta"><span>${tr`Last date ${niceDate(f.closes)}`}</span><span>${f.opens > today() ? tr`Form opens ${niceDate(f.opens)}` : leftText(f.closes, today())}</span>${f.sure ? "" : `<span class="unchecked">${tr("Please confirm")}</span>`}</p></li>`).join("")}</ul>${all}`
      : `<p>${tr("Nothing new since your last visit. New jobs that fit you will show here.")}</p>${all}`;
    read(); draw();
  } catch { at.innerHTML = `<p class="stale">${tr("The job list did not load. Check your connection and reload the page.")}</p>`; }
}

// ---------- alerts ----------
let install = null;
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); install = e; alerts(); });
addEventListener("appinstalled", () => { install = null; alerts(); });
async function alerts() {
  const at = $("#alerts"); at.hidden = !hasAnswers();
  if (at.hidden) return;
  const now = await state(), button = (id, t) => `<p><button type="button" class="second" id="${id}">${t}</button></p>`;
  at.innerHTML = `<h3>${tr("Alerts on this phone or computer")}</h3>${{
    cannot: `<p>${tr("This browser cannot look for jobs while the site is closed. Open this page now and then, and new jobs will be waiting here. Alerts work in Chrome on Android.")}</p>`,
    home: `<p>${tr("To get alerts, first add this site to your home screen, then open it from there. In Chrome, open the menu and choose “Add to Home screen”.")}</p>${install ? button("install", tr("Add to home screen")) : ""}`,
    blocked: `<p>${tr("Notifications are blocked for this site. Allow them in your browser’s site settings, then open this page again.")}</p>`,
    off: `<p>${tr("Get a notification when a new job fits you, or when a job you saved closes soon.")}</p>${button("on", tr("Turn on alerts"))}`,
    on: `<p>${tr("Alerts are on. Your browser looks for new jobs about once a day, and it chooses the time. Do not rely on alerts alone for a last date.")}</p>${button("off", tr("Turn off alerts"))}`,
  }[now]}`;
}
$("#alerts").addEventListener("click", async (e) => {
  const id = e.target.closest("button")?.id;
  if (!id) return;
  try { if (id === "install") { await install.prompt(); install = null; } else if (id === "on") await turnOn(); else await turnOff(); } catch { /* the box below shows how things stand */ }
  alerts();
});

// ---------- papers ----------
const KIND_NAMES = trAll(["CV or resume", "Photo", "Signature", "Mark sheet", "Certificate", "Photo ID", "Other"]);
const KINDS = ["cv", "photo", "sign", "marks", "cert", "id", "other"].map((k, i) => [k, KIND_NAMES[i]]);
const kindName = (k) => (KINDS.find(([x]) => x === k) || KINDS.at(-1))[1], note = $("#filenote"), add = $("#addfile");
add.kind.innerHTML = KINDS.map(([k, t]) => `<option value="${k}">${t}</option>`).join("");
let urls = [];
async function papers() {
  const list = (await files.all()).sort((a, b) => KINDS.findIndex(([k]) => k === a.kind) - KINDS.findIndex(([k]) => k === b.kind) || b.at.localeCompare(a.at));
  urls.forEach((u) => URL.revokeObjectURL(u)); urls = [];
  $("#filelist").innerHTML = list.map((f) => {
    const type = fileType(f.name), u = URL.createObjectURL(new Blob([f.blob], { type })); urls.push(u);
    return `<li data-id="${esc(f.id)}"><h3>${esc(kindName(f.kind))}</h3><p>${esc(f.name)}</p><p class="meta"><span>${sizeText(f.blob.size)}</span><span>${tr`Added ${niceDate(f.at.slice(0, 10))}`}</span></p><p class="linkrow">${/pdf|image/.test(type) ? `<a href="${u}" target="_blank" rel="noopener">${tr("Open")}</a>` : ""}<a href="${u}" download="${esc(f.name)}">${tr("Download")}</a><button type="button" class="remove">${tr("Delete")}</button></p></li>`;
  }).join("");
  return list;
}
add.addEventListener("submit", (e) => e.preventDefault());
add.file.addEventListener("change", async () => {
  const f = add.file.files[0]; add.file.value = "";
  if (!f) return;
  if (!fileType(f.name)) { note.textContent = tr("Choose a PDF, a photo (JPG, PNG or WebP) or a Word file."); return; }
  if (f.size > FILE_LIMIT) { note.textContent = tr`This file is ${sizeText(f.size)}. Choose one up to 10 MB.`; return; }
  try {
    const old = add.kind.value === "cv" ? (await files.all()).filter((x) => x.kind === "cv") : [];
    if (old.length && !confirm(tr("You already have a CV here. Replace it with this one?"))) return;
    await files.put({ id: crypto.randomUUID(), kind: add.kind.value, name: f.name, at: `${today()} ${stamp()}`, blob: new Blob([await f.arrayBuffer()]) });
    for (const x of old) await files.remove(x.id);
    navigator.storage?.persist?.().catch(() => {});
    await papers(); note.textContent = tr`Saved on this device: ${f.name}`;
  } catch { note.textContent = tr("This browser could not save the file. Private windows and full phones do not allow it."); }
});
$("#filelist").addEventListener("click", async (e) => {
  if (!e.target.closest(".remove")) return;
  const li = e.target.closest("li");
  if (!confirm(tr("Delete this file from this device?"))) return;
  await files.remove(li.dataset.id); await papers(); note.textContent = tr("Deleted."); add.kind.focus();
});

$("#wipe").addEventListener("click", async () => {
  if (!confirm(tr("Delete your answers, saved jobs, CV and papers from this device? This cannot be undone."))) return;
  await forget(); for (const b of [answers, saved, ticks, watching]) b.clear();
  try { await files.clear(); } catch { /* nothing was stored */ }
  location.reload();
});
news(); alerts(); papers().catch(() => { note.textContent = tr("This browser does not let the site keep files. Private windows often block it."); });

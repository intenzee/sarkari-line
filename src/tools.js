import { $, $$, download, ticks, today } from "./common.js";
import { niceDate } from "./engine.js";
import { esc } from "./render.js";
import { ageBetween, bestQuality, examScore, fromCgpa, percent, typingResult } from "./tools-core.js";
import { tr, trAll } from "./i18n.js";

const formIn = (id) => $(`#${id} form`), out = (id) => $(`#${id} output`), num = (el) => (el.value === "" ? NaN : Number(el.value));
for (const f of $$(".tools form")) f.addEventListener("submit", (e) => e.preventDefault());
const s1 = (n, one, many) => `${n} ${tr(n === 1 ? one : many)}`;

// Age
{ const f = formIn("age"); f.on.value = today();
  f.addEventListener("input", () => { const a = ageBetween(f.dob.value, f.on.value); out("age").textContent = a ? tr`${s1(a.years, "year", "years")}, ${s1(a.months, "month", "months")}, ${s1(a.days, "day", "days")} on ${niceDate(f.on.value)}` : f.dob.value && f.on.value ? tr("Check the two dates.") : ""; }); }

// Score, marks and CGPA
{ const f = formIn("score"); f.addEventListener("input", () => { const n = examScore({ right: num(f.right), wrong: num(f.wrong), mark: num(f.mark), cut: num(f.cut) }); out("score").textContent = n == null ? "" : tr`Your score: ${n}`; }); }
{ const f = formIn("marks"); f.addEventListener("input", () => { const p = percent(num(f.got), num(f.total)), c = fromCgpa(num(f.cgpa), num(f.times)); out("marks").textContent = [p == null ? "" : tr`Marks: ${p}%`, c == null ? "" : tr`CGPA: ${c}%`].filter(Boolean).join(". "); }); }

// Photo
{ const f = formIn("photo"), o = out("photo"), box = $("#p-out"); let link;
  f.addEventListener("submit", async () => {
    box.replaceChildren(); if (link) URL.revokeObjectURL(link);
    const file = f.file.files[0], w = num(f.w), hgt = num(f.h), kb = num(f.kb);
    if (!file) { o.textContent = tr("Choose a photo first."); return; }
    if (!(w >= 20 && w <= 4000 && hgt >= 20 && hgt <= 4000 && kb >= 3)) { o.textContent = tr("Check the width, height and size."); return; }
    o.textContent = tr("Working…");
    let img; try { img = await createImageBitmap(file); } catch { o.textContent = tr("This file could not be opened as a photo. Try a JPG or PNG."); return; }
    const c = document.createElement("canvas"); c.width = Math.round(w); c.height = Math.round(hgt);
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = "high";
    const k = (f.fit.value === "crop" ? Math.max : Math.min)(c.width / img.width, c.height / img.height);
    g.drawImage(img, (c.width - img.width * k) / 2, (c.height - img.height * k) / 2, img.width * k, img.height * k);
    const make = (q) => new Promise((done) => c.toBlob(done, "image/jpeg", q));
    const q = await bestQuality(async (x) => (await make(x)).size, kb * 1024);
    if (q == null) { o.textContent = tr`This cannot fit in ${kb} KB at this width and height. Make the width and height smaller.`; return; }
    const blob = await make(q); link = URL.createObjectURL(blob);
    o.textContent = tr`Ready: ${c.width} × ${c.height} pixels, ${(blob.size / 1024).toFixed(1)} KB.`;
    const pic = new Image(); pic.src = link; pic.alt = tr("Your resized photo");
    const b = document.createElement("button"); b.type = "button"; b.className = "second"; b.textContent = tr("Download JPG"); b.addEventListener("click", () => download("photo.jpg", blob));
    box.append(pic, b);
  }); }

// Typing. The passages were written for this site.
const TEXT = {
  en: "The village post office opens at nine in the morning. Farmers come with letters, students bring forms, and the postmaster weighs each packet with care. Outside, a tea seller keeps his kettle on a small stove and talks about the rain. When the bus arrives, two bags of mail are taken down and sorted by street. A young clerk reads the names aloud while another writes them in a register. By noon the queue is short, and the postman sets out on his bicycle along the canal road. He knows every house and every dog on the way. Some people wait for money from the city, some for news of an exam, and some only want to know if the river has gone down. In the evening the office is swept, the stamps are counted, and the book is closed until the next day.",
  hi: "गाँव का डाकघर सुबह नौ बजे खुलता है। किसान चिट्ठियाँ लाते हैं, छात्र अपने फॉर्म जमा करते हैं और डाकपाल हर पैकेट को ध्यान से तौलता है। बाहर एक चाय वाला अपनी केतली चूल्हे पर रखकर बारिश की बातें करता है। जब बस आती है तो डाक के दो थैले उतारे जाते हैं और गली के हिसाब से बाँटे जाते हैं। दोपहर तक भीड़ कम हो जाती है और डाकिया अपनी साइकिल पर नहर वाली सड़क से निकल पड़ता है। वह रास्ते का हर घर पहचानता है। कुछ लोग शहर से आने वाले पैसों की राह देखते हैं और कुछ परीक्षा की खबर की। शाम को दफ्तर साफ किया जाता है और रजिस्टर अगले दिन तक बंद कर दिया जाता है।",
};
{ const f = formIn("typing"), area = $("#t-in"), show = $("#t-text"), left = $("#t-left"), o = out("typing"); let from = 0, timer, target = "";
  const clock = (s) => { left.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  function ready() {
    clearInterval(timer); from = 0; area.value = ""; area.disabled = false; area.lang = f.lang.value; show.lang = f.lang.value;
    target = Array(f.min.value === "1" ? 1 : f.min.value === "5" ? 3 : 6).fill(TEXT[f.lang.value]).join(" "); show.textContent = target; show.scrollTop = 0; clock(f.min.value * 60);
  }
  function finish(sec) {
    clearInterval(timer); area.disabled = true;
    const r = typingResult(target, area.value, sec);
    o.textContent = tr`${r.net} words a minute after mistakes (${r.gross} before). ${s1(r.words, "word", "words")} typed, ${r.wrong} wrong, ${r.accuracy}% right.`;
  }
  area.addEventListener("input", () => {
    if (!from) { from = Date.now(); o.textContent = ""; const total = f.min.value * 60; timer = setInterval(() => { const s = Math.floor((Date.now() - from) / 1000); clock(Math.max(0, total - s)); if (s >= total) finish(total); }, 250); }
    show.scrollTop = Math.max(0, (area.value.length / target.length) * show.scrollHeight - show.clientHeight / 2);
    if (area.value.length >= target.length) finish(Math.max(1, (Date.now() - from) / 1000));
  });
  area.addEventListener("paste", (e) => e.preventDefault());
  f.addEventListener("change", (e) => { if (e.target !== area) { ready(); o.textContent = ""; } });
  f.addEventListener("reset", () => setTimeout(() => { ready(); o.textContent = ""; }));
  ready(); }

// Documents
{ const DOCS = trAll(["10th mark sheet and certificate (proof of date of birth)", "12th mark sheet", "ITI, diploma or degree mark sheets", "Category certificate (SC, ST, OBC or EWS), in the format the notice asks for", "Domicile or residence certificate", "Disability certificate, if you have one", "Discharge papers, for ex-servicemen", "Photo ID, such as Aadhaar", "Recent passport-size photo", "Signature on white paper", "Working mobile number and email", "No objection certificate, if you already have a government job"]);
  const done = ticks.get(); $("#d-list").innerHTML = DOCS.map((d, i) => `<label class="tick"><input type="checkbox" name="d${i}"${done[i] ? " checked" : ""}> ${esc(d)}</label>`).join("");
  $("#d-list").addEventListener("change", (e) => { const t = ticks.get(); t[e.target.name.slice(1)] = e.target.checked; ticks.set(t); }); }

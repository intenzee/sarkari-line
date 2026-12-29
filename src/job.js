// One job page: says whether the saved answers fit this job.
import { $, answers, load, share, today } from "./common.js";
import { buildProfile, evaluateJob } from "./engine.js";
import { esc } from "./render.js";
import { tr } from "./i18n.js";

$(".share").addEventListener("click", (e) => share(document.title, location.origin + location.pathname, e.currentTarget));
const f = answers.get();
if (f?.dob && f.level) {
  const box = $("#fit"), id = $(".jobpage").dataset.id;
  try {
    const { jobs } = await load("jobs.json"), r = evaluateJob(buildProfile(f), jobs.find((j) => j.id === id), today());
    const best = r.posts[0].verdict, n = r.posts.filter((p) => p.verdict === best).length;
    const head = r.status === "closed" ? tr("This job has closed") : { eligible: tr("Yes, you fit the rules"), confirm: tr("Maybe. Please confirm a few things"), not_eligible: tr("No, you do not fit the rules") }[best];
    const rows = r.posts[0].reasons.map((x) => `<li class="${x.state}"><span class="sign" role="img" aria-label="${{ yes: tr("Yes"), maybe: tr("Please confirm"), no: tr("No") }[x.state]}">${{ yes: "✓", maybe: "?", no: "✕" }[x.state]}</span><div><p>${esc(x.rule === "extra" ? tr`To confirm: ${x.text}` : x.text)}</p></div></li>`).join("");
    box.className = best;
    box.innerHTML = `<h2>${head}</h2><p>${r.posts.length > 1 ? `${best === "not_eligible" ? tr("Closest post") : n > 1 ? tr`${n} of ${r.posts.length} posts. For example` : tr`1 of ${r.posts.length} posts`}: <strong>${esc(r.posts[0].post.name)}</strong>` : tr("Based on the answers saved on this device.")}</p><ul class="reasons">${rows}</ul><p><a href="../check.html">${tr("Change my answers")}</a></p>`;
  } catch { /* the plain version of the box stays */ }
}

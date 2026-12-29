// Filters for the job list. The jobs are already in the page, so this only shows and hides them.
import { $, $$ } from "./common.js";
import { count } from "./render.js";
import { parseQuery, score } from "./search.js";
import { tr } from "./i18n.js";

const form = $("#jobfilters"), items = $$("#joblist .job"), stops = $$("#joblist .stop");
function draw() {
  const g = parseQuery(form.q.value), q = form.q2.value, state = form.state.value, level = form.level.value, work = form.work.value;
  let n = 0;
  for (const el of items) {
    const d = el.dataset, states = d.states.split(" ").filter(Boolean);
    // Central jobs have no state, so they stay in the list for every state.
    const on = (!q || d.q.split(" ").includes(q)) && (!state || !states.length || states.includes(state)) && (!level || d.level === level) && (!work || (d.work || "").split(" ").includes(work)) && (!g.length || score(`${el.textContent} ${d.en || ""}`, g) > 0);
    el.hidden = !on; if (on && el.isConnected) n++;
  }
  for (const s of stops) s.hidden = !$(".job:not([hidden])", s);
  $("#jobcount").textContent = count(n, "job") + (state ? tr(", including central jobs open to every state") : "");
  $("#nojobs").hidden = n > 0;
  const p = new URLSearchParams([["q", form.q.value.trim()], ["education", q], ["state", state], ["type", level], ["work", work]].filter(([, v]) => v));
  history.replaceState(null, "", p.size ? `?${p}` : location.pathname);
}
form.addEventListener("submit", (e) => e.preventDefault());
form.addEventListener("input", draw);
const p = new URLSearchParams(location.search);
form.q.value = p.get("q") || ""; form.q2.value = p.get("education") || ""; form.state.value = p.get("state") || ""; form.level.value = p.get("type") || ""; form.work.value = p.get("work") || "";
draw();

// Search, filters and "show more" for the lists of official notices.
import { $, $$, load, today } from "./common.js";
import { count, noticeItem } from "./render.js";
import { filterNotices, searchList } from "./search.js";
import { tr } from "./i18n.js";

const STEP = 40;
for (const board of $$(".board")) {
  const form = $("form", board), list = $(".notices", board), more = $(".more", board), found = $(".found", board);
  let data, shown = STEP, last = 0;
  const get = () => (data ??= Promise.all([load(`n-${board.dataset.kind}.json`), load("sites.json")]));
  async function draw() {
    const turn = ++last;
    let all, sites;
    try { [all, sites] = await get(); } catch { data = null; found.textContent = tr("The list did not load. Check your connection and try again."); return; }
    if (turn !== last) return;
    const q = form.q.value.trim();
    const hits = searchList(filterNotices(all, sites, { state: form.state.value, group: form.group.value, today: today() }), q, (n) => `${n.t} ${sites[n.s]?.name}`);
    list.innerHTML = hits.slice(0, shown).map((n) => noticeItem(n, sites[n.s])).join("");
    more.hidden = hits.length <= shown;
    found.textContent = hits.length ? count(hits.length, "notice") + tr(q ? ", best match first" : ", newest first") : tr("Nothing found. Try fewer words, or another state.");
    if ($$(".board").length === 1 && !$("#jobfilters")) {
      const p = new URLSearchParams([["q", q], ["state", form.state.value], ["type", form.group.value]].filter(([, v]) => v));
      history.replaceState(null, "", p.size ? `?${p}` : location.pathname);
    }
  }
  form.addEventListener("submit", (e) => e.preventDefault());
  form.addEventListener("input", () => { shown = STEP; draw(); });
  more.addEventListener("click", async () => { const at = list.children.length; shown += STEP; await draw(); $("a", list.children[at])?.focus(); });
  const p = new URLSearchParams(location.search);
  if (!$("#jobfilters") && (p.get("q") || p.get("state") || p.get("type"))) { form.q.value = p.get("q") || ""; form.state.value = p.get("state") || ""; form.group.value = p.get("type") || ""; draw(); }
}

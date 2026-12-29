// Reads every official site in data/sources.json and writes data/notices.json.
// Run: npm run collect. A site that fails keeps its last known notices for 14 days.
// npm run collect -- ssc bsf   reads only these. npm run collect -- --failed   reads only the sites that failed last time.
import { readFile, writeFile } from "node:fs/promises";
import https from "node:https";
import http from "node:http";
import tls from "node:tls";
import { constants } from "node:crypto";
import { gunzipSync, inflateSync, brotliDecompressSync } from "node:zlib";
import { parsePage, parseSsc, parseTable } from "../src/notices.js";

const at = (p) => new URL(`../${p}`, import.meta.url);
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
const all = JSON.parse(await readFile(at("data/sources.json"), "utf8"));
const args = process.argv.slice(2);
const old = await readFile(at("data/notices.json"), "utf8").then(JSON.parse, () => ({ notices: [], status: {} }));
const only = args.includes("--failed") ? Object.keys(old.status).filter((k) => old.status[k].error) : args;
if (args.includes("--failed") && !only.length) { console.log("Every site answered last time."); process.exit(); }
const sources = only.length ? all.filter((s) => only.includes(s.id)) : all;

// Some government servers are old and need this flag to connect. Certificates are still fully checked.
const agent = new https.Agent({ secureOptions: constants.SSL_OP_LEGACY_SERVER_CONNECT });
// Some servers forget to send the middle certificate of their chain. This second try supplies it.
const extra = (await readFile(at("data/extra-certificates.pem"), "utf8")).match(/-----BEGIN[\s\S]*?END CERTIFICATE-----/g);
const agent2 = new https.Agent({ secureOptions: constants.SSL_OP_LEGACY_SERVER_CONNECT, ca: [...tls.rootCertificates, ...tls.getCACertificates("system"), ...extra] });
const unzip = { gzip: gunzipSync, deflate: inflateSync, br: brotliDecompressSync };
function get(url, hops = 5, jar = "", via = agent) {
  return new Promise((done, fail) => {
    const secure = url.startsWith("https:");
    const req = (secure ? https : http).get(url, {
      ...(secure ? { agent: via } : {}), signal: AbortSignal.timeout(25000),
      headers: { "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (compatible; notice-reader)", accept: "text/html,application/json;q=0.9,*/*;q=0.5", "accept-encoding": "gzip, deflate, br", ...(jar ? { cookie: jar } : {}) },
    }, (res) => {
      const chunks = [];
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && hops) {
        res.resume();
        const next = [jar, ...(res.headers["set-cookie"] || []).map((c) => c.split(";")[0])].filter(Boolean).join("; ");
        return done(get(new URL(res.headers.location, url).href, hops - 1, next, via));
      }
      if (res.statusCode !== 200) { res.resume(); return fail(new Error(`HTTP ${res.statusCode}`)); }
      res.on("data", (c) => chunks.push(c)).on("error", fail).on("end", () => {
        try { const b = Buffer.concat(chunks), f = unzip[res.headers["content-encoding"]]; done({ url, body: (f ? f(b) : b).toString("utf8") }); } catch (e) { fail(e); }
      });
    });
    req.on("error", fail);
  });
}

async function read(s) {
  const { url, body } = await get(s.url).catch((e) => {
    if (/certificate/i.test(e.message)) return get(s.url, 5, "", agent2);
    if (/HTTP 4/.test(e.message)) throw e;
    return get(s.url); // one retry
  });
  if (s.type === "table") return parseTable(body, { ...s, url }, today);
  return s.id === "ssc" ? parseSsc(JSON.parse(body), s, today) : parsePage(body, { ...s, url }, today);
}

const notices = [], status = only.length ? { ...old.status } : {};
const queue = [...sources];
await Promise.all(Array.from({ length: 24 }, async () => {
  for (let s; (s = queue.shift());) {
    try {
      const got = await read(s);
      notices.push(...got);
      status[s.id] = { ok: today, n: got.length };
    } catch (e) {
      const last = old.status[s.id]?.ok;
      const keep = last && (Date.parse(today) - Date.parse(last)) / 864e5 <= 14 ? old.notices.filter((n) => n.s === s.id && !(n.e < today)) : [];
      notices.push(...keep);
      status[s.id] = { ...(last ? { ok: last } : {}), n: keep.length, error: String(e.cause?.code || e.message).slice(0, 60) };
    }
  }
}));
if (only.length) notices.push(...old.notices.filter((n) => !only.includes(n.s)));

const seen = new Set();
const list = notices.filter((n) => { const k = n.u + n.t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "").slice(0, 60); return !seen.has(k) && seen.add(k); })
  .sort((a, b) => (b.d || "").localeCompare(a.d || "") || a.s.localeCompare(b.s) || a.t.localeCompare(b.t));
await writeFile(at("data/notices.json"), `{"collectedAt":${JSON.stringify(new Date().toISOString())},"status":${JSON.stringify(status)},"notices":[\n${list.map((n) => JSON.stringify(n)).join(",\n")}\n]}\n`);
const bad = Object.entries(status).filter(([, v]) => v.error);
console.log(`${list.length} notices from ${Object.values(status).filter((v) => v.n).length} of ${all.length} sites.`);
if (bad.length) console.log("Could not read:", bad.map(([k, v]) => `${k} (${v.error})`).join(", "));

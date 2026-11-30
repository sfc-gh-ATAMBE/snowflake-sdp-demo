// Captures every GET /api/* response the UI can request into public/static-api/*.json,
// plus question/response pairs for the chat and analyst chips, for the GitHub Pages build.
//   node scripts/snapshot-api.mjs http://127.0.0.1:3099
import fs from "node:fs";
import path from "node:path";

const base = process.argv[2] || "http://127.0.0.1:3099";
const out = path.join("public", "static-api");
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

// MUST match staticApiKey() in src/lib/api-fetch.ts
function staticApiKey(url) {
  const u = new URL(url, "http://local");
  const route = u.pathname.replace(/^.*?\/api\//, "").replace(/\/+$/, "").replace(/\//g, "_");
  const query = [...u.searchParams.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}-${v}`).join("_");
  return (route + (query ? `__${query}` : "")).replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 180);
}
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : /\.(tsx?|jsx?)$/.test(e.name) ? [p] : [];
  });
}

const urls = new Set();
for (const f of walk("src/app/api")) {
  if (f.endsWith("route.ts") && /export\s+async\s+function\s+GET/.test(fs.readFileSync(f, "utf8")))
    urls.add("/api/" + path.relative("src/app/api", path.dirname(f)).split(path.sep).join("/"));
}
for (const f of walk("src").filter(f => !f.includes(`${path.sep}api${path.sep}`))) {
  for (const m of fs.readFileSync(f, "utf8").matchAll(/["'`](\/api\/[^"'`$]+)["'`]/g)) urls.add(m[1]);
}
const ctx = fs.readFileSync("src/lib/context.tsx", "utf8");
const ids = [...ctx.matchAll(/\{\s*id:\s*"([a-z0-9_-]+)",\s*label:[^}]*slug:/g)].map(m => m[1]);
for (const id of ids) for (const t of ["opening", "closing"]) urls.add(`/api/narrative?phase=${id}&type=${t}`);
const year = new Date().getFullYear();
urls.add(`/api/reports/cube?year=${year}`); urls.add(`/api/reports/cube?year=${year - 1}`);

let fail = 0;
for (const u of [...urls].sort()) {
  let res;
  try { res = await fetch(base + u); } catch (e) { console.log(`FAIL ${u} ${e}`); fail++; continue; }
  const body = await res.text();
  if (res.status === 405) continue;
  if (!res.ok) { console.log(`skip ${res.status} ${u}`); continue; }
  fs.writeFileSync(path.join(out, staticApiKey(u) + ".json"), body);
}

// Chat + analyst chips: real responses for the exact suggestion texts
const qs = JSON.parse(fs.readFileSync("scripts/pages-questions.json", "utf8"));
async function qa(route, field, list, file) {
  const pairs = [];
  for (const q of [...list, "__fallback__"]) {
    const res = await fetch(base + route, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [field]: q === "__fallback__" ? "hello" : q, history: [] }) });
    if (!res.ok) { console.log(`FAIL ${res.status} ${route} ${q}`); fail++; continue; }
    pairs.push({ q, r: await res.json() });
  }
  fs.writeFileSync(path.join(out, file), JSON.stringify(pairs));
  console.log(`${file}: ${pairs.length} pairs`);
}
await qa("/api/agent-chat", "message", qs.chat, "agent-chat-qa.json");
await qa("/api/analyst", "question", qs.analyst, "analyst-qa.json");

console.log(`${fs.readdirSync(out).length} snapshot files, ${fail} failures`);
process.exit(fail ? 1 : 0);

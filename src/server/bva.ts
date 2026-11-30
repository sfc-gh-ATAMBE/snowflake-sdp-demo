// Budget vs Actual / Forecast vs Forecast: configurable row hierarchy, deterministic
// driver explanation with GL evidence, commentary workflow and JE drill-down.
// The explanation is rule-based (no LLM) so the same variance always gets the same draft.
import { all, one, run, audit, placeholders } from "./db.ts";
import { COST_CENTERS, DEPARTMENTS, CATEGORIES, ENTITIES, fyMonths, fyOf, CLOSE_MONTH, label, type Scope, ccsInScope, monthLabel, VERSIONS } from "../lib/dims.ts";
import { FN_OF_CC } from "./queries.ts";

export type Dim = "fn" | "group" | "dept" | "cc" | "cat" | "entity";
export const DIMS: { id: Dim; label: string }[] = [
  { id: "fn", label: "Function" }, { id: "group", label: "Leader group" }, { id: "dept", label: "Department" },
  { id: "cc", label: "Cost center" }, { id: "cat", label: "Spend category" }, { id: "entity", label: "Entity" },
];
export type Mode = "month" | "qtd" | "ytd" | "fy";
export type Query = { a: string; b: string; period: string; mode: Mode; rows: Dim[]; cats?: string[]; depts?: string[]; scope: Scope };

const CC = Object.fromEntries(COST_CENTERS.map(c => [c.id, c]));
const DEPT = Object.fromEntries(DEPARTMENTS.map(d => [d.id, d]));
function dimValue(d: Dim, cc: string, cat: string): string {
  switch (d) {
    case "fn": return FN_OF_CC[cc]; case "group": return DEPT[CC[cc].dept].group; case "dept": return CC[cc].dept;
    case "cc": return cc; case "cat": return cat; case "entity": return CC[cc].entity;
  }
}
function dimLabel(d: Dim, v: string): string {
  switch (d) {
    case "fn": return label.fn(v); case "group": return v; case "dept": return label.dept(v);
    case "cc": return label.cc(v); case "cat": return label.cat(v); case "entity": return label.entity(v);
  }
}

export function periodMonths(period: string, mode: Mode): string[] {
  const fy = fyMonths(fyOf(period)); const i = fy.indexOf(period);
  if (mode === "month") return [period];
  if (mode === "qtd") return fy.slice(Math.floor(i / 3) * 3, i + 1);
  if (mode === "ytd") return fy.slice(0, i + 1);
  return fy;
}
export function periodLabel(period: string, mode: Mode) {
  const fy = fyOf(period); const q = Math.floor(fyMonths(fy).indexOf(period) / 3) + 1;
  return mode === "month" ? monthLabel(period) : mode === "qtd" ? `Q${q} FY${fy} to date (${monthLabel(period)})` : mode === "ytd" ? `FY${fy} YTD (${monthLabel(period)})` : `FY${fy} full year`;
}

type Cell = { cc: string; cat: string; a: number; b: number; py: number };
function cells(q: Query): Cell[] {
  const months = periodMonths(q.period, q.mode);
  let ccs = ccsInScope(q.scope);
  if (q.depts?.length) ccs = ccs.filter(c => q.depts!.includes(CC[c].dept));
  const cats = q.cats?.length ? q.cats : CATEGORIES.map(c => c.id);
  if (!ccs.length) return [];
  const pyMonths = months.map(m => `${Number(m.slice(0, 4)) - 1}${m.slice(4)}`);
  const sumBy = (ver: string, ms: string[]) => new Map(all<{ cc: string; cat: string; v: number }>(
    `SELECT cc, cat, SUM(amount) v FROM fact_opex WHERE version = ? AND month IN (${placeholders(ms.length)}) AND cc IN (${placeholders(ccs.length)}) AND cat IN (${placeholders(cats.length)}) GROUP BY cc, cat`,
    ver, ...ms, ...ccs, ...cats).map(r => [`${r.cc}|${r.cat}`, r.v]));
  const A = sumBy(q.a, months), B = sumBy(q.b, months), P = sumBy("ACT", pyMonths);
  const keys = new Set([...A.keys(), ...B.keys()]);
  return [...keys].map(k => { const [cc, cat] = k.split("|"); return { cc, cat, a: A.get(k) ?? 0, b: B.get(k) ?? 0, py: P.get(k) ?? 0 }; });
}

export type Node = { key: string; dim: Dim; value: string; label: string; depth: number; a: number; b: number; py: number; v: number; children: Node[]; commentary?: { status: string; text: string } };

export function table(q: Query) {
  const cs = cells(q);
  const cmp = `${q.a}|${q.b}`;
  const comments = new Map(all<{ node: string; final: string; draft: string; status: string }>("SELECT node, final, draft, status FROM commentary WHERE cmp = ? AND period = ? AND mode = ? AND status != 'rejected'", cmp, q.period, q.mode).map(c => [c.node, c]));
  const build = (rows: Cell[], depth: number, prefix: string): Node[] => {
    if (depth >= q.rows.length) return [];
    const d = q.rows[depth]; const groups = new Map<string, Cell[]>();
    for (const c of rows) { const v = dimValue(d, c.cc, c.cat); if (!groups.has(v)) groups.set(v, []); groups.get(v)!.push(c); }
    return [...groups.entries()].map(([v, g]) => {
      const key = `${prefix}${prefix ? "|" : ""}${d}:${v}`;
      const a = g.reduce((s, c) => s + c.a, 0), b = g.reduce((s, c) => s + c.b, 0), py = g.reduce((s, c) => s + c.py, 0);
      const cm = comments.get(key);
      return { key, dim: d, value: v, label: dimLabel(d, v), depth, a, b, py, v: a - b, children: build(g, depth + 1, key), commentary: cm ? { status: cm.status, text: cm.final || cm.draft } : undefined };
    }).sort((x, y) => Math.abs(y.v) - Math.abs(x.v));
  };
  const tree = build(cs, 0, "");
  const tot = { a: cs.reduce((s, c) => s + c.a, 0), b: cs.reduce((s, c) => s + c.b, 0), py: cs.reduce((s, c) => s + c.py, 0) };
  // Revenue block (product), favorable when over.
  const months = periodMonths(q.period, q.mode);
  const rev = (ver: string) => new Map(all<{ product: string; v: number }>(`SELECT product, SUM(revenue) v FROM fact_revenue WHERE version = ? AND month IN (${placeholders(months.length)}) GROUP BY product`, ver, ...months).map(r => [r.product, r.v]));
  const ra = rev(q.a), rb = rev(q.b);
  const revenue = [...new Set([...ra.keys(), ...rb.keys()])].map(p => ({ product: p, label: label.product(p), a: ra.get(p) ?? 0, b: rb.get(p) ?? 0 }));
  return { tree, total: tot, revenue, periodLabel: periodLabel(q.period, q.mode), aLabel: label.version(q.a), bLabel: label.version(q.b), months };
}

// ---- Explanation ---------------------------------------------------------
function nodeFilter(node: string) {
  const f: Partial<Record<Dim, string>> = {};
  for (const part of node.split("|")) { const [d, v] = part.split(":"); f[d as Dim] = v; }
  return f;
}
const TIMING = /(moved to|slipped|shifted|not received|timing|true-up|flight)/i;

export type Driver = { cc: string; cat: string; label: string; v: number; share: number; direction: "same" | "offset"; evidence: string[]; nature: "timing" | "run-rate" | "one-time" | "unexplained"; forecastImpact: number };

export function explain(q: Query, node: string) {
  const f = nodeFilter(node);
  const cs = cells(q).filter(c => (Object.entries(f) as [Dim, string][]).every(([d, v]) => dimValue(d, c.cc, c.cat) === v));
  const V = cs.reduce((s, c) => s + c.a - c.b, 0);
  const A = cs.reduce((s, c) => s + c.a, 0), B = cs.reduce((s, c) => s + c.b, 0);
  const months = periodMonths(q.period, q.mode);
  const sign = Math.sign(V) || 1;
  const items = cs.map(c => ({ ...c, v: c.a - c.b })).filter(c => Math.abs(c.v) >= 1);
  const same = items.filter(c => Math.sign(c.v) === sign).sort((x, y) => Math.abs(y.v) - Math.abs(x.v));
  const opp = items.filter(c => Math.sign(c.v) !== sign).sort((x, y) => Math.abs(y.v) - Math.abs(x.v));
  const picked: typeof items = []; let cum = 0;
  for (const c of same) { if (picked.length >= 5 || (cum >= 0.75 * Math.abs(V) && picked.length > 0)) break; picked.push(c); cum += Math.abs(c.v); }
  const offsets = opp.filter(c => Math.abs(c.v) >= 0.1 * Math.abs(V)).slice(0, 3);
  const actualMonths = months.filter(m => m <= CLOSE_MONTH);
  const fcMonths = fyMonths(27).filter(m => m > CLOSE_MONTH);
  const isActual = q.a === "ACT" || q.b === "ACT";
  const drivers: Driver[] = [...picked, ...offsets].map(c => {
    const evidence: string[] = []; let nature: Driver["nature"] = "unexplained";
    if (isActual && actualMonths.length) {
      const jes = all<{ memo: string; amount: number; vendor: string; je_id: string }>(`SELECT je_id, memo, amount, vendor FROM je WHERE cc = ? AND cat = ? AND month IN (${placeholders(actualMonths.length)}) ORDER BY ABS(amount) DESC`, c.cc, c.cat, ...actualMonths);
      const specific = jes.filter(j => !/ - \d{4}-\d{2}$/.test(j.memo));
      for (const j of specific.slice(0, 2)) evidence.push(`${j.je_id} ${j.vendor}: "${j.memo}"${j.amount ? ` (${j.amount >= 0 ? "+" : "-"}$${(Math.abs(j.amount) / 1e6).toFixed(1)}M)` : ""}`);
      if (specific.length) nature = specific.some(j => TIMING.test(j.memo)) ? "timing" : /unbudgeted|diligence|one-time/i.test(specific[0].memo) ? "one-time" : "run-rate";
      else if (jes.length) evidence.push(`Spread across ${jes.length} entries, largest ${jes[0].vendor} $${(jes[0].amount / 1e6).toFixed(1)}M; no single unusual posting`);
    }
    if (["SAL", "BEN", "SBC", "COM"].includes(c.cat)) {
      const slipped = one<{ n: number }>("SELECT COUNT(*) n FROM tbh WHERE cc = ? AND orig_start < start_month AND status != 'cancelled'", c.cc)?.n ?? 0;
      if (slipped) { evidence.push(`${slipped} open reqs in ${c.cc} start later than originally planned (Headcount Studio)`); if (nature === "unexplained" || nature === "run-rate") nature = "timing"; }
    }
    // How the working forecast treats this line for the rest of the year vs the comparison forecast.
    const restDelta = (one<{ v: number }>(`SELECT SUM(w.amount) - COALESCE(SUM(j.amount), 0) v FROM fact_opex w LEFT JOIN fact_opex j ON j.version = 'FC_JUL26' AND j.month = w.month AND j.cc = w.cc AND j.cat = w.cat WHERE w.version = 'WF' AND w.cc = ? AND w.cat = ? AND w.month IN (${placeholders(fcMonths.length)})`, c.cc, c.cat, ...fcMonths)?.v) ?? 0;
    if (Math.abs(restDelta) > 0.25 * Math.abs(c.v)) evidence.push(`Working forecast ${restDelta >= 0 ? "adds" : "removes"} $${(Math.abs(restDelta) / 1e6).toFixed(1)}M for Aug-Jan vs the Jul Forecast${Math.sign(restDelta) !== Math.sign(c.v) ? " (reverses)" : " (carried forward)"}`);
    return { cc: c.cc, cat: c.cat, label: `${label.cc(c.cc)} / ${label.cat(c.cat)}`, v: c.v, share: V ? c.v / V : 0, direction: Math.sign(c.v) === sign ? "same" : "offset", evidence, nature, forecastImpact: restDelta };
  });
  const coverage = picked.reduce((s, c) => s + c.v, 0) / (V || 1);
  const nodeLabel = (Object.entries(f) as [Dim, string][]).map(([d, v]) => dimLabel(d, v)).join(" / ") || "Total opex";
  const over = V > 0;
  const fmt = (x: number) => `$${(Math.abs(x) / 1e6).toFixed(1)}M`;
  const natureText = (d: Driver) => d.nature === "timing" ? "timing" : d.nature === "one-time" ? "one-time" : d.nature === "run-rate" ? "run-rate" : "to be confirmed";
  const lines = [
    `${nodeLabel} was ${fmt(V)} ${over ? "over" : "under"} ${label.version(q.b)} for ${periodLabel(q.period, q.mode)} (${B ? ((V / B) * 100).toFixed(1) : "n/a"}%; ${fmt(A)} vs ${fmt(B)}).`,
    `${picked.length} driver${picked.length === 1 ? " explains" : "s explain"} ${Math.round(Math.abs(coverage) * 100)}% of the variance:`,
    ...drivers.filter(d => d.direction === "same").map((d, i) => `${i + 1}. ${d.label}: ${d.v > 0 ? "+" : "-"}${fmt(d.v)} (${natureText(d)})${d.evidence[0] ? ` - ${d.evidence[0].replace(/^JE\d+ /, "")}` : ""}${fcNote(d)}`),
    ...(offsets.length ? [`Partly offset by ${drivers.filter(d => d.direction === "offset").map(d => `${d.label} ${d.v > 0 ? "+" : "-"}${fmt(d.v)} (${natureText(d)})`).join("; ")}.`] : []),
  ];
  function fcNote(d: Driver) {
    if (Math.abs(d.forecastImpact) <= 0.25 * Math.abs(d.v)) return "";
    return Math.sign(d.forecastImpact) !== Math.sign(d.v) ? `; working forecast reverses ${fmt(d.forecastImpact)} in Aug-Jan` : `; working forecast carries ${d.forecastImpact > 0 ? "+" : "-"}${fmt(d.forecastImpact)} into Aug-Jan`;
  }
  const timing = drivers.filter(d => d.direction === "same" && d.nature === "timing").reduce((s, d) => s + d.v, 0);
  if (Math.abs(timing) > 0.2 * Math.abs(V)) lines.push(`${fmt(timing)} of the variance is timing and is expected to reverse in coming months.`);
  return { node, nodeLabel, a: A, b: B, v: V, coverage, drivers, draft: lines.join("\n"), method: "Rule-based: largest same-direction drivers until 75% of the variance is covered, offsets above 10%, evidence from Workday GL entries and Headcount Studio." };
}

export function saveCommentary(q: Query, node: string, body: { draft: string; final: string; status: string; feedback?: string }) {
  if (!["accepted", "edited", "rejected"].includes(body.status)) throw new Error("Bad status");
  const cmp = `${q.a}|${q.b}`; const now = new Date().toISOString();
  const ex = one<{ id: number }>("SELECT id FROM commentary WHERE cmp = ? AND period = ? AND mode = ? AND node = ?", cmp, q.period, q.mode, node);
  const final = String(body.final ?? "").slice(0, 4000), draft = String(body.draft ?? "").slice(0, 4000);
  if (ex) run("UPDATE commentary SET draft = ?, final = ?, status = ?, feedback = ?, updated_at = ? WHERE id = ?", draft, final, body.status, body.feedback ?? null, now, ex.id);
  else run("INSERT INTO commentary (cmp, period, mode, node, draft, final, status, feedback, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)", cmp, q.period, q.mode, node, draft, final, body.status, body.feedback ?? null, now, now);
  audit("BvA", `Commentary ${body.status}`, `${node} (${label.version(q.a)} vs ${label.version(q.b)}, ${periodLabel(q.period, q.mode)})`);
}

export function reviewPack(q: Query) {
  const cmp = `${q.a}|${q.b}`;
  const rows = all<{ node: string; final: string; draft: string; status: string; feedback: string | null; updated_at: string }>("SELECT node, final, draft, status, feedback, updated_at FROM commentary WHERE cmp = ? AND period = ? AND mode = ? AND status != 'rejected' ORDER BY updated_at", cmp, q.period, q.mode);
  return rows.map(r => ({ ...r, label: (Object.entries(nodeFilter(r.node)) as [Dim, string][]).map(([d, v]) => dimLabel(d, v)).join(" / ") }));
}

export function journal(node: string, period: string, mode: Mode, scope: Scope) {
  const f = nodeFilter(node);
  const months = periodMonths(period, mode).filter(m => m <= CLOSE_MONTH);
  const ccs = ccsInScope(scope).filter(cc => (Object.entries(f) as [Dim, string][]).every(([d, v]) => d === "cat" || dimValue(d, cc, "") === v));
  if (!months.length || !ccs.length) return { rows: [], note: "No actuals in this period" };
  const cats = f.cat ? [f.cat] : CATEGORIES.map(c => c.id);
  const rows = all<{ je_id: string; month: string; cc: string; cat: string; vendor: string; memo: string; amount: number; source: string }>(
    `SELECT * FROM je WHERE month IN (${placeholders(months.length)}) AND cc IN (${placeholders(ccs.length)}) AND cat IN (${placeholders(cats.length)}) ORDER BY ABS(amount) DESC LIMIT 200`, ...months, ...ccs, ...cats);
  return { rows: rows.map(r => ({ ...r, ccLabel: label.cc(r.cc), catLabel: label.cat(r.cat) })), note: rows.length ? "" : "Journal detail is loaded for May-Jul 2026 actuals" };
}

export function parseQuery(p: URLSearchParams | Record<string, unknown>, scope: Scope): Query {
  const g = (k: string) => (p instanceof URLSearchParams ? p.get(k) : (p[k] as string | undefined)) ?? undefined;
  const ver = (v: string | undefined, d: string) => (v && VERSIONS.some(x => x.id === v) ? v : d);
  const period = g("period") && /^\d{4}-\d{2}$/.test(g("period")!) && [25, 26, 27].includes(fyOf(g("period")!)) ? g("period")! : CLOSE_MONTH;
  const mode = (["month", "qtd", "ytd", "fy"].includes(g("mode") ?? "") ? g("mode") : "month") as Mode;
  const rows = (g("rows") ?? "dept,cc,cat").split(",").filter((r): r is Dim => DIMS.some(d => d.id === r)).slice(0, 4);
  const list = (k: string) => (g(k) ?? "").split(",").filter(Boolean);
  return { a: ver(g("a"), "ACT"), b: ver(g("b"), "FC_JUL26"), period, mode, rows: rows.length ? rows : ["dept", "cc", "cat"], cats: list("cats").filter(c => CATEGORIES.some(x => x.id === c)), depts: list("depts").filter(d => DEPARTMENTS.some(x => x.id === d)), scope };
}
export const ENTITY_IDS = ENTITIES.map(e => e.id);

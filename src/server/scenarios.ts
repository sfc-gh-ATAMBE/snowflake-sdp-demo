// Scenario engine: levers applied on top of a base version (default the working forecast).
import { all, run, audit, placeholders } from "./db.ts";
import { fyMonths, CLOSE_MONTH, VERSIONS } from "../lib/dims.ts";
import { pnlByMonth, sumLines, PNL_LINES, FN_OF_CC, type PnlLine } from "./queries.ts";
import { openReqCost } from "./headcount.ts";

export type Levers = { consumption: number; ai: number; hiring: number; cloudCost: number; marketing: number };
export const DEFAULT_LEVERS: Levers = { consumption: 0, ai: 0, hiring: 1, cloudCost: 0, marketing: 0 };
const FY27 = fyMonths(27);
const FC = FY27.filter(m => m > CLOSE_MONTH);

export function runScenario(l: Levers, base = "WF") {
  for (const [k, v] of Object.entries(l)) if (!Number.isFinite(v) || (k === "hiring" ? v < 0 || v > 1.5 : Math.abs(v) > 0.5)) throw new Error(`Lever ${k} out of range`);
  const months = pnlByMonth(base, FY27);
  const rev = all<{ month: string; product: string; v: number }>(`SELECT month, product, SUM(revenue) v FROM fact_revenue WHERE version = ? AND month IN (${placeholders(FC.length)}) GROUP BY month, product`, base, ...FC);
  const hosting = all<{ month: string; cc: string; v: number }>(`SELECT month, cc, SUM(amount) v FROM fact_opex WHERE version = ? AND cat = 'HST' AND month IN (${placeholders(FC.length)}) GROUP BY month, cc`, base, ...FC);
  const mktg = all<{ month: string; cc: string; v: number }>(`SELECT month, cc, SUM(amount) v FROM fact_opex WHERE version = ? AND cat IN ('MKP','EVT') AND month IN (${placeholders(FC.length)}) GROUP BY month, cc`, base, ...FC);
  const scen: Record<string, Record<PnlLine, number>> = JSON.parse(JSON.stringify(months));
  const revFactor: Record<string, number> = {};
  for (const r of rev) {
    const k = FC.indexOf(r.month) + 1;
    const f = Math.pow(1 + (r.product === "AIS" ? l.ai : l.consumption), k);
    scen[r.month].product_rev += r.v * (f - 1);
    revFactor[r.month] = (revFactor[r.month] ?? 0) + r.v * f;
  }
  const baseRev = Object.fromEntries(FC.map(m => [m, months[m].product_rev]));
  for (const h of hosting) {
    // Consumption-driven hosting (cost of revenue) scales with revenue; unit cost lever applies to all hosting.
    const volume = FN_OF_CC[h.cc] === "COR" ? (revFactor[h.month] ?? baseRev[h.month]) / baseRev[h.month] : 1;
    const fn = FN_OF_CC[h.cc];
    scen[h.month][fn] += h.v * (volume * (1 + l.cloudCost) - 1);
  }
  for (const m of mktg) scen[m.month][FN_OF_CC[m.cc]] += m.v * l.marketing;
  // Hiring pace: share of open-req cost realized, spread across S&M / R&D / G&A / COR by current mix.
  const reqCost = openReqCost() * (l.hiring - 1);
  const fnMix = { COR: 0.13, SM: 0.40, RD: 0.35, GA: 0.12 } as const;
  for (const m of FC) for (const [fn, sh] of Object.entries(fnMix)) scen[m][fn as PnlLine] += reqCost * sh / FC.length;
  for (const m of FY27) {
    const o = scen[m]; o.revenue = o.product_rev + o.ps_rev; o.gross_profit = o.revenue - o.COR; o.opex = o.SM + o.RD + o.GA; o.op_income = o.gross_profit - o.opex;
  }
  const plan = sumLines(Object.values(pnlByMonth("PLAN_FY27", FY27)));
  const quarters = [0, 1, 2, 3].map(q => {
    const ms = FY27.slice(q * 3, q * 3 + 3);
    return { quarter: `Q${q + 1}`, base: ms.reduce((s, m) => s + months[m].product_rev, 0), scenario: ms.reduce((s, m) => s + scen[m].product_rev, 0), plan: ms.reduce((s, m) => s + (pnlByMonth("PLAN_FY27", [m])[m].product_rev), 0) };
  });
  return { base: sumLines(Object.values(months)), scenario: sumLines(Object.values(scen)), plan, lines: PNL_LINES, quarters };
}

export function compareVersions(ids: string[]) {
  const ok = ids.filter(id => VERSIONS.some(v => v.id === id)).slice(0, 4);
  return { lines: PNL_LINES, versions: ok.map(id => ({ id, label: VERSIONS.find(v => v.id === id)!.label, totals: sumLines(Object.values(pnlByMonth(id, id === "PLAN_FY26" ? fyMonths(26) : id === "ACT" ? fyMonths(26) : FY27))), fy: id === "PLAN_FY26" || id === "ACT" ? 26 : 27 })) };
}

export function listScenarios() {
  return all<{ id: number; name: string; base: string; levers: string; created_at: string }>("SELECT * FROM scenario ORDER BY id").map(s => ({ ...s, levers: JSON.parse(s.levers) as Levers }));
}
export function saveScenario(name: string, levers: Levers) {
  const n = name.trim().slice(0, 80);
  if (!n) throw new Error("Name is required");
  runScenario(levers);
  run("INSERT INTO scenario (name, base, levers, created_at) VALUES (?,?,?,?)", n, "WF", JSON.stringify(levers), new Date().toISOString());
  audit("Scenarios", "Saved scenario", n);
}
export function deleteScenario(id: number) { run("DELETE FROM scenario WHERE id = ?", id); }

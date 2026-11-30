// Seed generator for the local demo database.
// Public anchors (see data/SOURCES.md) set quarterly/annual totals; all detail
// below them (cost centers, categories, products, segments, roster) is synthetic.
import type { DatabaseSync } from "node:sqlite";
import {
  COST_CENTERS, DEPARTMENTS, CATEGORIES, PRODUCTS, SEGMENTS, ENTITIES, VERSIONS,
  fyMonths, addMonths, monthsBetween, fyOf, type FunctionId,
} from "../lib/dims.ts";

// ---- Public anchors ($M) -------------------------------------------------
export const PUBLIC = {
  productRevenueQ: {
    25: [789.587, 829.25, 900.282, 943.303],
    26: [996.813, 1090.496, 1158.408, 1226.6], // Q3 derived: FY total 4,472.317 less Q1, Q2, Q4
    27: [1330, 1490], // press-release rounded figures
  } as Record<number, number[]>,
  psRevenueFY: { 25: 163.974, 26: 211.629 } as Record<number, number>,
  opexFY: {
    25: { COR: 1214.673, SM: 1672.092, RD: 1783.379, GA: 412.262 },
    26: { COR: 1537.805, SM: 2062.137, RD: 1969.472, GA: 549.697 },
  } as Record<number, Record<FunctionId, number>>,
  headcountJan: { "2025-01": 7834, "2026-01": 9060 } as Record<string, number>,
  fy27Guidance: { initial: 5660, afterQ1: 5840, afterQ2: 6070 },
};

// Synthetic version targets ($M product revenue FY27) — public where noted.
const REV_TARGET: Record<string, number> = {
  PLAN_FY26: 4250, PLAN_FY27: PUBLIC.fy27Guidance.initial, FC_MAY26: PUBLIC.fy27Guidance.afterQ1,
  FC_JUN26: 5915, FC_JUL26: 5985, WF: PUBLIC.fy27Guidance.afterQ2,
};
const OPEX_PLAN: Record<string, Record<FunctionId, number>> = {
  PLAN_FY26: { COR: 1480, SM: 2105, RD: 2010, GA: 530 },
  PLAN_FY27: { COR: 1870, SM: 2380, RD: 2245, GA: 605 },
};
const FY27_ACT_GROWTH: Record<FunctionId, number> = { COR: 1.31, SM: 1.13, RD: 1.12, GA: 1.07 };

// ---- Deterministic RNG ---------------------------------------------------
function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const R = rng(20261130);
const noise = (pct: number) => 1 + (R() * 2 - 1) * pct;

// ---- Allocation tables ---------------------------------------------------
const DEPT_W: Record<string, number> = {
  CLD: 0.72, SUP: 0.16, PSV: 0.12,
  FSL: 0.46, SEN: 0.16, CSM: 0.10, MKT: 0.22, PAR: 0.06,
  ENG: 0.52, AIE: 0.22, EIN: 0.12, PRD: 0.14,
  FIN: 0.30, LGL: 0.20, PPL: 0.22, ITS: 0.28,
};
const MIX: Record<string, Record<string, number>> = {
  CLD: { HST: .78, SAL: .08, BEN: .02, SBC: .04, SWS: .03, DNA: .04, OTH: .01 },
  SUP: { SAL: .52, BEN: .13, SBC: .14, SWS: .07, CON: .08, TNE: .02, FAC: .03, OTH: .01 },
  PSV: { SAL: .50, BEN: .12, SBC: .10, CON: .18, TNE: .06, FAC: .02, OTH: .02 },
  FSL: { SAL: .38, BEN: .09, SBC: .14, COM: .22, TNE: .07, SWS: .03, FAC: .04, REC: .02, OTH: .01 },
  SEN: { SAL: .50, BEN: .12, SBC: .18, COM: .06, TNE: .06, SWS: .02, FAC: .04, HST: .02 },
  CSM: { SAL: .52, BEN: .13, SBC: .16, COM: .04, TNE: .04, SWS: .05, FAC: .04, OTH: .02 },
  MKT: { SAL: .22, BEN: .05, SBC: .08, MKP: .36, EVT: .20, TNE: .03, SWS: .04, CON: .02 },
  PAR: { SAL: .40, BEN: .10, SBC: .12, MKP: .25, TNE: .06, CON: .05, OTH: .02 },
  ENG: { SAL: .44, BEN: .10, SBC: .30, HST: .06, CON: .04, SWS: .02, FAC: .03, DNA: .01 },
  AIE: { SAL: .30, BEN: .07, SBC: .24, HST: .30, CON: .05, SWS: .02, FAC: .02 },
  EIN: { SAL: .36, BEN: .08, SBC: .22, HST: .18, SWS: .10, FAC: .03, DNA: .03 },
  PRD: { SAL: .48, BEN: .11, SBC: .28, SWS: .04, TNE: .03, CON: .03, FAC: .03 },
  FIN: { SAL: .40, BEN: .10, SBC: .15, PFE: .20, SWS: .08, FAC: .04, OTH: .03 },
  LGL: { SAL: .32, BEN: .08, SBC: .12, PFE: .42, FAC: .03, OTH: .03 },
  PPL: { SAL: .38, BEN: .09, SBC: .12, REC: .22, SWS: .10, FAC: .05, OTH: .04 },
  ITS: { SAL: .30, BEN: .07, SBC: .10, SWS: .35, CON: .08, DNA: .07, FAC: .03 },
};
const CC_MIX_OVERRIDE: Record<string, Record<string, number>> = {
  "4220": { HST: .80, SAL: .10, BEN: .02, SBC: .08 },
  "2410": { EVT: .70, SAL: .12, BEN: .03, SBC: .05, TNE: .05, CON: .05 },
  "1130": { HST: .25, SAL: .40, BEN: .10, SBC: .15, SWS: .10 },
};
function mixFor(cc: string, dept: string) {
  const m = CC_MIX_OVERRIDE[cc] ?? MIX[dept];
  const s = Object.values(m).reduce((a, b) => a + b, 0);
  return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v / s]));
}
// Within-year month weights (index 0 = Feb) by category.
function seasonal(cat: string): number[] {
  const base = Array.from({ length: 12 }, (_, i) => 1 + 0.12 * (i - 5.5) / 11);
  const w = base.map((b, i) => {
    if (cat === "EVT") return i === 4 ? 6.5 : 0.6; // Summit in June
    if (cat === "COM") return b * ([2, 5, 8].includes(i) ? 1.5 : i === 11 ? 2.1 : 0.85);
    if (cat === "TNE") return b * (i === 0 ? 1.9 : 1);
    if (cat === "MKP") return b * ([2, 5, 8, 11].includes(i) ? 1.2 : 0.95);
    return b;
  });
  const s = w.reduce((a, b) => a + b, 0);
  return w.map(x => x / s);
}
const QSPLIT = [0.318, 0.334, 0.348];

// ---- Revenue mix over time ----------------------------------------------
function productShares(month: string): Record<string, number> {
  const t = monthsBetween("2024-02", month).length - 1; // 0..
  const ais = Math.min(0.02 + t * 0.0022, 0.11);
  const sto = 0.112 - t * 0.0006;
  const dtx = 0.022 - t * 0.00012;
  return { CMP: 1 - ais - sto - dtx, STO: sto, DTX: dtx, AIS: ais };
}
const PRICE: Record<string, Record<string, number>> = {
  CMP: { GSA: 2.35, ENT: 2.75, COM: 3.05, PUB: 2.95 },
  AIS: { GSA: 2.35, ENT: 2.75, COM: 3.05, PUB: 2.95 },
  STO: { GSA: 20.5, ENT: 22.5, COM: 23.0, PUB: 22.0 },
  DTX: { GSA: 17.0, ENT: 19.0, COM: 20.0, PUB: 19.0 },
};

type RevRow = [string, string, string, string, string, number, number, number]; // ver, month, prod, seg, ent, units, price, rev

// July actual price realization vs forecast: larger Compute commitments at deeper discounts; AI list price holds.
const JULY_PRICE_REALIZATION: Record<string, number> = { CMP: 0.992, AIS: 1.012, STO: 1, DTX: 1 };

function splitRevenue(ver: string, month: string, totalM: number, prodOverride?: Record<string, number>): RevRow[] {
  const ps = productShares(month);
  const rows: RevRow[] = [];
  for (const p of PRODUCTS) {
    const pTot = prodOverride?.[p.id] ?? totalM * ps[p.id];
    for (const s of SEGMENTS) for (const e of ENTITIES) {
      const rev = pTot * s.share * e.revShare * 1e6;
      const price = PRICE[p.id][s.id] * (e.id === "US01" ? 1 : 1.04) * (ver === "ACT" && month === "2026-07" ? JULY_PRICE_REALIZATION[p.id] : 1);
      rows.push([ver, month, p.id, s.id, e.id, rev / price, price, rev]);
    }
  }
  return rows;
}

function actualMonthlyRevenue(): Record<string, number> {
  const out: Record<string, number> = {};
  for (const fy of [25, 26, 27]) {
    const months = fyMonths(fy);
    PUBLIC.productRevenueQ[fy].forEach((q, qi) => QSPLIT.forEach((w, j) => { out[months[qi * 3 + j]] = q * w; }));
  }
  return out;
}

// Geometric path from base so that sum(path) = remaining.
function growthPath(base: number, n: number, remaining: number): number[] {
  let lo = -0.05, hi = 0.15;
  for (let k = 0; k < 60; k++) {
    const g = (lo + hi) / 2;
    let s = 0, v = base; for (let i = 0; i < n; i++) { v *= 1 + g; s += v; }
    if (s > remaining) hi = g; else lo = g;
  }
  const g = (lo + hi) / 2; const out: number[] = []; let v = base;
  for (let i = 0; i < n; i++) { v *= 1 + g; out.push(v); }
  return out;
}

// ---- Schema --------------------------------------------------------------
const SCHEMA = `
CREATE TABLE meta (k TEXT PRIMARY KEY, v TEXT);
CREATE TABLE version (id TEXT PRIMARY KEY, label TEXT, kind TEXT, fy INT, last_actual TEXT, status TEXT, updated_at TEXT, sort INT);
CREATE TABLE fact_opex (version TEXT, month TEXT, cc TEXT, cat TEXT, amount REAL, PRIMARY KEY (version, month, cc, cat));
CREATE TABLE fact_revenue (version TEXT, month TEXT, product TEXT, segment TEXT, entity TEXT, units REAL, price REAL, revenue REAL, PRIMARY KEY (version, month, product, segment, entity));
CREATE TABLE fact_other (version TEXT, month TEXT, line TEXT, amount REAL, PRIMARY KEY (version, month, line));
CREATE TABLE opex_method (version TEXT, cc TEXT, cat TEXT, method TEXT, param REAL, PRIMARY KEY (version, cc, cat));
CREATE TABLE je (je_id TEXT PRIMARY KEY, month TEXT, cc TEXT, cat TEXT, vendor TEXT, memo TEXT, amount REAL, source TEXT);
CREATE TABLE employee (emp_id TEXT PRIMARY KEY, cc TEXT, entity TEXT, level TEXT, job_code TEXT, hire_month TEXT, term_month TEXT, base REAL);
CREATE TABLE tbh (req_id TEXT PRIMARY KEY, cc TEXT, entity TEXT, level TEXT, job_code TEXT, start_month TEXT, start_day INT, orig_start TEXT, base REAL, source TEXT, status TEXT);
CREATE TABLE hc_assumption (dept TEXT, key TEXT, value REAL, proposed REAL, rationale TEXT, status TEXT, PRIMARY KEY (dept, key));
CREATE TABLE hc_calib (cc TEXT, month TEXT, factor REAL, shares TEXT, PRIMARY KEY (cc, month));
CREATE TABLE commentary (id INTEGER PRIMARY KEY AUTOINCREMENT, cmp TEXT, period TEXT, mode TEXT, node TEXT, draft TEXT, final TEXT, status TEXT, feedback TEXT, created_at TEXT, updated_at TEXT);
CREATE TABLE submission (version TEXT, dept TEXT, status TEXT, updated_at TEXT, note TEXT, PRIMARY KEY (version, dept));
CREATE TABLE audit (id INTEGER PRIMARY KEY AUTOINCREMENT, ts TEXT, module TEXT, action TEXT, detail TEXT);
CREATE TABLE scenario (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, base TEXT, levers TEXT, created_at TEXT);
CREATE INDEX ix_opex_cc ON fact_opex (cc, version);
CREATE INDEX ix_je ON je (month, cc, cat);
CREATE INDEX ix_emp_cc ON employee (cc);
`;

const VENDORS: Record<string, string[]> = {
  HST: ["Hyperscaler A", "Hyperscaler B", "Hyperscaler C"],
  SWS: ["SaaS Vendor 14", "SaaS Vendor 22", "SaaS Vendor 31"],
  CON: ["Contractor Firm 7", "Contractor Firm 12", "Outsourcer 3"],
  TNE: ["Corporate Card - Air", "Corporate Card - Hotel", "Corporate Card - Meals"],
  MKP: ["Media Agency 2", "Digital Ads Network", "Content Studio 5"],
  EVT: ["Venue Partner 1", "Event Agency 4", "AV Production 2"],
  PFE: ["Law Firm 9", "Audit Firm 1", "Advisory Firm 6"],
  FAC: ["Landlord - HQ", "Landlord - Regional", "Facilities Services"],
  REC: ["Recruiting Agency 3", "Job Board Network"],
  DNA: ["Fixed Asset Subledger"], OTH: ["Misc Vendors"],
  SAL: ["Payroll - US", "Payroll - International"], BEN: ["Benefits Provider", "Payroll Taxes"],
  SBC: ["Equity Admin (non-cash)"], COM: ["Commission Accrual"],
};

// July close variances: ACT Jul vs FC_JUL26 Jul ($), with GL evidence.
export const JULY_SHOCKS: { cc: string; cat: string; amt: number; vendor: string; memo: string }[] = [
  { cc: "4220", cat: "HST", amt: 9.0e6, vendor: "Hyperscaler B", memo: "Reserved GPU capacity - inference cluster expansion" },
  { cc: "1100", cat: "HST", amt: 5.5e6, vendor: "Hyperscaler A", memo: "Consumption-driven hosting above forecast - Americas regions" },
  { cc: "2410", cat: "EVT", amt: -7.2e6, vendor: "Venue Partner 1", memo: "Summit venue final invoice not received; accrual true-up moved to Aug" },
  { cc: "2100", cat: "SAL", amt: -3.8e6, vendor: "Payroll - US", memo: "TBH start dates slipped (18 reqs moved to Aug-Sep)" },
  { cc: "2110", cat: "SAL", amt: -1.1e6, vendor: "Payroll - International", memo: "TBH start dates slipped (5 reqs)" },
  { cc: "2100", cat: "TNE", amt: 1.6e6, vendor: "Corporate Card - Hotel", memo: "Q2-end customer executive briefings" },
  { cc: "4120", cat: "CON", amt: 2.7e6, vendor: "Contractor Firm 12", memo: "Contractor extension - developer platform migration" },
  { cc: "5200", cat: "PFE", amt: 2.1e6, vendor: "Law Firm 9", memo: "M&A diligence fees (unbudgeted)" },
  { cc: "2400", cat: "MKP", amt: -1.4e6, vendor: "Media Agency 2", memo: "Campaign flight shifted to Aug" },
];
const JULY_REV_BEAT: Record<string, number> = { CMP: 0.024, AIS: 0.12, STO: -0.008, DTX: 0.01 };

// ---- Main ----------------------------------------------------------------
export function seed(db: DatabaseSync) {
  const t0 = Date.now();
  db.exec("PRAGMA journal_mode=WAL; PRAGMA synchronous=OFF;");
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type IN ('table','index') AND name NOT LIKE 'sqlite_%'").all() as { name: string }[];
  for (const t of tables.filter(t => !t.name.startsWith("ix_"))) db.exec(`DROP TABLE IF EXISTS ${t.name}`);
  db.exec(SCHEMA);
  db.exec("BEGIN");

  const insOpex = db.prepare("INSERT OR REPLACE INTO fact_opex VALUES (?,?,?,?,?)");
  const insRev = db.prepare("INSERT OR REPLACE INTO fact_revenue VALUES (?,?,?,?,?,?,?,?)");
  const insOther = db.prepare("INSERT OR REPLACE INTO fact_other VALUES (?,?,?,?)");
  const opex: Record<string, Map<string, number>> = {}; // ver -> key(month|cc|cat) -> $
  const put = (ver: string, month: string, cc: string, cat: string, amt: number) => {
    (opex[ver] ??= new Map()).set(`${month}|${cc}|${cat}`, amt);
  };
  const get = (ver: string, month: string, cc: string, cat: string) => opex[ver]?.get(`${month}|${cc}|${cat}`) ?? 0;

  // Allocate function totals to cells for one fiscal year.
  const allocate = (ver: string, fy: number, totals: Record<string, number>, withNoise: boolean, onlyMonths?: Set<string>) => {
    const months = fyMonths(fy);
    for (const cc of COST_CENTERS) {
      const dept = DEPARTMENTS.find(d => d.id === cc.dept)!;
      const deptTotal = totals[dept.fn] * DEPT_W[dept.id] * 1e6;
      const ccTotal = deptTotal * cc.w;
      for (const [cat, share] of Object.entries(mixFor(cc.id, dept.id))) {
        const w = seasonal(cat);
        months.forEach((m, i) => {
          if (onlyMonths && !onlyMonths.has(m)) return;
          put(ver, m, cc.id, cat, ccTotal * share * w[i] * (withNoise ? noise(0.04) : 1));
        });
      }
    }
    if (!withNoise || onlyMonths) return;
    // Re-scale so each function ties exactly to its annual total after noise.
    for (const fn of Object.keys(totals)) {
      const keys = [...opex[ver].keys()].filter(k => { const [m, cc] = k.split("|"); return months.includes(m) && DEPARTMENTS.find(d => d.id === COST_CENTERS.find(c => c.id === cc)!.dept)!.fn === fn; });
      const s = keys.reduce((a, k) => a + opex[ver].get(k)!, 0);
      const f = totals[fn] * 1e6 / s;
      for (const k of keys) opex[ver].set(k, opex[ver].get(k)! * f);
    }
  };

  // ACT FY25, FY26 from GAAP totals.
  allocate("ACT", 25, PUBLIC.opexFY[25], true);
  allocate("ACT", 26, PUBLIC.opexFY[26], true);
  // FY27 actuals Feb-Jun: FY26 same month x growth (Jul set after forecasts).
  for (const m of monthsBetween("2026-02", "2026-06")) {
    const prior = addMonths(m, -12);
    for (const cc of COST_CENTERS) for (const cat of CATEGORIES) {
      const v = get("ACT", prior, cc.id, cat.id); if (!v) continue;
      put("ACT", m, cc.id, cat.id, v * FY27_ACT_GROWTH[DEPARTMENTS.find(d => d.id === cc.dept)!.fn] * noise(0.03));
    }
  }
  allocate("PLAN_FY26", 26, OPEX_PLAN.PLAN_FY26, false);
  allocate("PLAN_FY27", 27, OPEX_PLAN.PLAN_FY27, false);

  // Revenue: actuals.
  const actRev = actualMonthlyRevenue();
  const revByVer: Record<string, Record<string, number>> = { ACT: {} };
  const revRows: RevRow[] = [];
  for (const [m, v] of Object.entries(actRev)) {
    if (m > "2026-07") continue;
    revByVer.ACT[m] = v; revRows.push(...splitRevenue("ACT", m, v));
  }
  // Plans: smooth growth paths.
  const planRev = (ver: string, fy: number, base: number) => {
    const months = fyMonths(fy); const path = growthPath(base, 12, REV_TARGET[ver]);
    revByVer[ver] = {}; months.forEach((m, i) => { revByVer[ver][m] = path[i]; revRows.push(...splitRevenue(ver, m, path[i])); });
  };
  planRev("PLAN_FY26", 26, actRev["2025-01"] * 0.99);
  planRev("PLAN_FY27", 27, actRev["2026-01"] * 0.985);

  // Forecast versions: copy actuals through lastActual, then growth to target.
  const fyM27 = fyMonths(27);
  const buildForecast = (ver: string, lastActual: string) => {
    revByVer[ver] = {};
    const act = fyM27.filter(m => m <= lastActual), fc = fyM27.filter(m => m > lastActual);
    const actSum = act.reduce((s, m) => s + actRev[m], 0);
    const path = growthPath(actRev[lastActual], fc.length, REV_TARGET[ver] - actSum);
    act.forEach(m => { revByVer[ver][m] = actRev[m]; revRows.push(...splitRevenue(ver, m, actRev[m])); });
    fc.forEach((m, i) => {
      revByVer[ver][m] = path[i];
      if (ver === "FC_JUL26" && m === "2026-07") {
        // Forecast for July sits below the actual beat, by product.
        const ps = productShares(m); const over: Record<string, number> = {};
        for (const p of PRODUCTS) over[p.id] = actRev[m] * ps[p.id] / (1 + JULY_REV_BEAT[p.id]);
        revByVer[ver][m] = Object.values(over).reduce((a, b) => a + b, 0);
        revRows.push(...splitRevenue(ver, m, 0, over));
      } else revRows.push(...splitRevenue(ver, m, path[i]));
    });
    // Opex: actual months copy ACT; forecast months = plan shape x version factor (COR follows revenue).
    const f: Record<FunctionId, number> = ver === "FC_MAY26" ? { COR: 1.02, SM: 1.0, RD: 1.01, GA: 1.0 }
      : ver === "FC_JUN26" ? { COR: 1.035, SM: 0.995, RD: 1.015, GA: 1.01 } : ver === "FC_JUL26" ? { COR: 1.045, SM: 0.99, RD: 1.02, GA: 1.015 }
      : { COR: 1.06, SM: 0.985, RD: 1.03, GA: 1.02 };
    for (const cc of COST_CENTERS) {
      const fn = DEPARTMENTS.find(d => d.id === cc.dept)!.fn;
      for (const cat of CATEGORIES) for (const m of fyM27) {
        if (m <= lastActual) { const v = get("ACT", m, cc.id, cat.id); if (v) put(ver, m, cc.id, cat.id, v); continue; }
        const p = get("PLAN_FY27", m, cc.id, cat.id); if (!p) continue;
        const revAdj = fn === "COR" && cat.id === "HST" ? (revByVer[ver][m] / revByVer.PLAN_FY27[m]) : 1;
        put(ver, m, cc.id, cat.id, p * f[fn] * revAdj);
      }
    }
  };
  buildForecast("FC_MAY26", "2026-04");
  buildForecast("FC_JUN26", "2026-05");
  buildForecast("FC_JUL26", "2026-06");

  // Jul Forecast expected the Summit final invoice in July; it has not arrived (timing).
  put("FC_JUL26", "2026-07", "2410", "EVT", get("FC_JUL26", "2026-07", "2410", "EVT") + 7.5e6);
  // ACT July = Jul forecast x small noise + shocks.
  for (const cc of COST_CENTERS) for (const cat of CATEGORIES) {
    const v = get("FC_JUL26", "2026-07", cc.id, cat.id); if (!v) continue;
    put("ACT", "2026-07", cc.id, cat.id, v * noise(0.012));
  }
  for (const s of JULY_SHOCKS) put("ACT", "2026-07", s.cc, s.cat, get("ACT", "2026-07", s.cc, s.cat) + s.amt);

  // Working forecast (Aug cycle): actuals through Jul; Aug-Jan from Jul forecast with reforecast moves.
  buildForecast("WF", "2026-07");
  put("WF", "2026-08", "2410", "EVT", get("WF", "2026-08", "2410", "EVT") + 7.2e6); // Summit true-up lands in Aug
  for (const m of fyM27.filter(m => m > "2026-07")) put("WF", m, "4220", "HST", get("WF", m, "4220", "HST") * 1.35);

  // Hosting in the region cost centers is planned as % of product revenue (driver method).
  const driverParam: Record<string, number> = {};
  const wfFc = fyM27.filter(m => m > "2026-07");
  for (const cc of ["1100", "1110", "1120"]) {
    const p = wfFc.reduce((s, m) => s + get("WF", m, cc, "HST"), 0) / wfFc.reduce((s, m) => s + revByVer.WF[m] * 1e6, 0);
    driverParam[cc] = p;
    for (const m of wfFc) put("WF", m, cc, "HST", revByVer.WF[m] * 1e6 * p);
  }

  for (const [ver, map] of Object.entries(opex)) for (const [k, v] of map) { const [m, cc, cat] = k.split("|"); insOpex.run(ver, m, cc, cat, Math.round(v)); }
  for (const r of revRows) insRev.run(r[0], r[1], r[2], r[3], r[4], r[5], r[6], Math.round(r[7]));

  // Professional services revenue (fact_other).
  for (const fy of [25, 26]) fyMonths(fy).forEach((m, i) => insOther.run("ACT", m, "PS_REV", Math.round(PUBLIC.psRevenueFY[fy] * 1e6 * (1 + 0.1 * (i - 5.5) / 11) / 12)));
  for (const ver of ["ACT", "PLAN_FY26", "PLAN_FY27", "FC_MAY26", "FC_JUN26", "FC_JUL26", "WF"]) {
    for (const m of [...fyMonths(26), ...fyMonths(27)]) {
      if (ver === "ACT" && (fyOf(m) === 26 || m > "2026-07")) continue;
      if (ver === "PLAN_FY26" && fyOf(m) !== 26) continue;
      if (ver !== "ACT" && ver !== "PLAN_FY26" && fyOf(m) !== 27) continue;
      insOther.run(ver, m, "PS_REV", Math.round((fyOf(m) === 26 ? 17.2 : 21.5) * 1e6 * noise(ver === "ACT" ? 0.05 : 0)));
    }
  }

  // Default forecast methods for WF rows.
  const insMethod = db.prepare("INSERT OR REPLACE INTO opex_method VALUES (?,?,?,?,?)");
  for (const k of new Set([...opex.WF.keys()].map(k => k.split("|").slice(1).join("|")))) {
    const [cc, cat] = k.split("|");
    const cdef = CATEGORIES.find(c => c.id === cat)!;
    const isDriver = cat === "HST" && cc in driverParam;
    insMethod.run("WF", cc, cat, isDriver ? "driver" : cdef.kind === "HC" ? "headcount" : "manual", isDriver ? driverParam[cc] : null);
  }

  // Journal entries for May-Jul actuals.
  const insJe = db.prepare("INSERT INTO je VALUES (?,?,?,?,?,?,?,?)");
  let jeN = 100000;
  for (const m of ["2026-05", "2026-06", "2026-07"]) for (const cc of COST_CENTERS) for (const cat of CATEGORIES) {
    let v = get("ACT", m, cc.id, cat.id); if (!v) continue;
    const shock = m === "2026-07" ? JULY_SHOCKS.find(s => s.cc === cc.id && s.cat === cat.id) : undefined;
    if (shock && shock.amt > 0) { insJe.run(`JE${jeN++}`, m, cc.id, cat.id, shock.vendor, shock.memo, Math.round(shock.amt), "Workday GL"); v -= shock.amt; }
    if (shock && shock.amt < 0) insJe.run(`JE${jeN++}`, m, cc.id, cat.id, shock.vendor, shock.memo, 0, "Workday GL");
    const vendors = VENDORS[cat.id] ?? ["Misc Vendors"]; const k = Math.min(vendors.length, 2 + Math.floor(R() * 3));
    const parts = Array.from({ length: k }, () => 0.5 + R()); const ps = parts.reduce((a, b) => a + b, 0);
    parts.forEach((p, i) => insJe.run(`JE${jeN++}`, m, cc.id, cat.id, vendors[i % vendors.length], `${CATEGORIES.find(c => c.id === cat.id)!.label} - ${m}`, Math.round(v * p / ps), "Workday GL"));
  }

  seedHeadcount(db);
  seedWorkflow(db);
  const setMeta = db.prepare("INSERT OR REPLACE INTO meta VALUES (?,?)");
  setMeta.run("seeded_at", new Date().toISOString());
  setMeta.run("close_month", "2026-07");
  db.exec("COMMIT");
  return { ms: Date.now() - t0 };
}

// ---- Headcount -----------------------------------------------------------
const FAMILY: Record<string, string> = { CLD: "SRE", SUP: "SUP", PSV: "PSC", FSL: "AE", SEN: "SE", CSM: "CSM", MKT: "MKT", PAR: "PTR", ENG: "SWE", AIE: "MLE", EIN: "SWE", PRD: "PM", FIN: "FIN", LGL: "LGL", PPL: "PPL", ITS: "ITE" };
const LEVEL_BASE: Record<string, number> = { IC1: 110e3, IC2: 135e3, IC3: 165e3, IC4: 205e3, IC5: 255e3, IC6: 320e3, M1: 230e3, M2: 290e3, M3: 360e3, M4: 450e3 };
const LEVEL_DIST: [string, number][] = [["IC1", .06], ["IC2", .16], ["IC3", .26], ["IC4", .22], ["IC5", .12], ["IC6", .04], ["M1", .07], ["M2", .04], ["M3", .02], ["M4", .01]];
const LOC: Record<string, number> = { US01: 1, UK01: 0.78, NL01: 0.74, AU01: 0.8, JP01: 0.7 };
const HC_FN_SHARE: Record<FunctionId, number> = { COR: 0.13, SM: 0.40, RD: 0.35, GA: 0.12 };
const ATTR_BY_DEPT: Record<string, number> = { FSL: 0.135, SEN: 0.085, CSM: 0.10, SUP: 0.105, MKT: 0.09, ENG: 0.07, AIE: 0.06 };

function pickLevel() { let r = R(); for (const [l, p] of LEVEL_DIST) { if ((r -= p) <= 0) return l; } return "IC3"; }
const ccHcWeights = COST_CENTERS.map(cc => {
  const d = DEPARTMENTS.find(x => x.id === cc.dept)!;
  const peopleShare = 1 - (CC_MIX_OVERRIDE[cc.id]?.HST ?? MIX[d.id].HST ?? 0) - (MIX[d.id].MKP ?? 0) - (MIX[d.id].EVT ?? 0) - (MIX[d.id].PFE ?? 0);
  return { cc, w: HC_FN_SHARE[d.fn] * DEPT_W[d.id] * cc.w * Math.max(peopleShare, 0.1) };
});
function pickCc() { const tot = ccHcWeights.reduce((s, x) => s + x.w, 0); let r = R() * tot; for (const x of ccHcWeights) { if ((r -= x.w) <= 0) return x.cc; } return ccHcWeights[0].cc; }

function seedHeadcount(db: DatabaseSync) {
  const ins = db.prepare("INSERT INTO employee VALUES (?,?,?,?,?,?,?,?)");
  let n = 10000;
  type E = { id: string; cc: string; entity: string; level: string; job: string; hire: string; term: string | null; base: number };
  const emps: E[] = [];
  const mk = (hire: string): E => {
    const cc = pickCc(); const level = pickLevel(); const entity = R() < 0.82 ? cc.entity : ENTITIES[1 + Math.floor(R() * 4)].id;
    return { id: `E${n++}`, cc: cc.id, entity, level, job: `${FAMILY[cc.dept]}-${level}`, hire, term: null, base: Math.round(LEVEL_BASE[level] * LOC[entity] * noise(0.08) / 100) * 100 };
  };
  // Opening population at end of Jan 2024.
  const open = 7020;
  for (let i = 0; i < open; i++) emps.push(mk(addMonths("2024-01", -Math.floor(R() * 72))));
  const targets: [string, number][] = [["2025-01", PUBLIC.headcountJan["2025-01"]], ["2026-01", PUBLIC.headcountJan["2026-01"]], ["2026-07", 9545]];
  let active = open, prevT = "2024-01", prevN = open;
  for (const [tm, tn] of targets) {
    const months = monthsBetween(addMonths(prevT, 1), tm);
    months.forEach((m, i) => {
      const goal = Math.round(prevN + (tn - prevN) * (i + 1) / months.length);
      const live = emps.filter(e => !e.term);
      let terms = 0;
      for (const e of live) {
        const a = ATTR_BY_DEPT[COST_CENTERS.find(c => c.id === e.cc)!.dept] ?? 0.08;
        if (R() < a / 12) { e.term = m; terms++; }
      }
      active -= terms;
      const hires = Math.max(0, goal - active);
      for (let h = 0; h < hires; h++) emps.push(mk(m));
      active += hires;
    });
    prevT = tm; prevN = tn;
  }
  for (const e of emps) ins.run(e.id, e.cc, e.entity, e.level, e.job, e.hire, e.term, e.base);

  // Open reqs (TBH) for Aug-Jan; Field Sales reqs that slipped from Jun/Jul.
  const insT = db.prepare("INSERT INTO tbh VALUES (?,?,?,?,?,?,?,?,?,?,?)");
  let r = 50000;
  const fcMonths = ["2026-08", "2026-09", "2026-10", "2026-11", "2026-12", "2027-01"];
  for (let i = 0; i < 470; i++) {
    const cc = pickCc(); const level = pickLevel(); const entity = cc.entity;
    const start = fcMonths[Math.min(5, Math.floor(R() * R() * 7))];
    insT.run(`R${r++}`, cc.id, entity, level, `${FAMILY[cc.dept]}-${level}`, start, 1, start, Math.round(LEVEL_BASE[level] * LOC[entity] / 100) * 100, "plan", "approved");
  }
  for (const [cc, k] of [["2100", 18], ["2110", 5]] as [string, number][]) for (let i = 0; i < k; i++) {
    const c = COST_CENTERS.find(x => x.id === cc)!; const level = R() < 0.6 ? "IC4" : "IC5";
    const orig = R() < 0.5 ? "2026-06" : "2026-07"; const start = R() < 0.6 ? "2026-08" : "2026-09";
    insT.run(`R${r++}`, cc, c.entity, level, `AE-${level}`, start, 1, orig, Math.round(LEVEL_BASE[level] * LOC[c.entity] / 100) * 100, "plan", "approved");
  }

  // System-proposed assumptions, derived from roster history.
  const insA = db.prepare("INSERT INTO hc_assumption VALUES (?,?,?,?,?,?)");
  const live = (m: string) => emps.filter(e => e.hire <= m && (!e.term || e.term > m));
  for (const d of DEPARTMENTS) {
    const ccs = new Set(COST_CENTERS.filter(c => c.dept === d.id).map(c => c.id));
    const avg = (live("2025-07").filter(e => ccs.has(e.cc)).length + live("2026-07").filter(e => ccs.has(e.cc)).length) / 2;
    const leavers = emps.filter(e => ccs.has(e.cc) && e.term && e.term > "2025-07" && e.term <= "2026-07").length;
    const ttm = avg ? leavers / avg : 0.08;
    const planned = 0.09;
    insA.run(d.id, "attrition", planned, Math.round(ttm * 1000) / 1000,
      `Trailing-12-month attrition ${(ttm * 100).toFixed(1)}% (${leavers} leavers on avg HC ${Math.round(avg)}) vs ${(planned * 100).toFixed(1)}% in the current forecast.`,
      Math.abs(ttm - planned) >= 0.02 ? "proposed" : "approved");
    const slipped = d.id === "FSL";
    insA.run(d.id, "start_lag", 0, slipped ? 1 : 0,
      slipped ? "23 Field Sales reqs started 1-2 months later than planned this quarter; propose a 1-month lag on open reqs." : "Recent reqs started on plan; no lag proposed.",
      slipped ? "proposed" : "approved");
    insA.run(d.id, "merit", 0.035, 0.035, "Annual merit cycle effective Apr; already reflected in actuals.", "approved");
  }
}

// ---- Workflow, commentary, audit ---------------------------------------
function seedWorkflow(db: DatabaseSync) {
  const insV = db.prepare("INSERT INTO version VALUES (?,?,?,?,?,?,?,?)");
  const st: Record<string, [string, string]> = {
    ACT: ["Actuals", "2026-08-06T18:00:00Z"], PLAN_FY26: ["Approved", "2025-02-20T17:00:00Z"], PLAN_FY27: ["Approved", "2026-02-19T17:00:00Z"],
    FC_MAY26: ["Locked", "2026-05-14T22:00:00Z"], FC_JUN26: ["Locked", "2026-06-12T22:00:00Z"], FC_JUL26: ["Locked", "2026-07-15T22:00:00Z"], WF: ["Draft", "2026-08-07T15:30:00Z"],
  };
  VERSIONS.forEach((v, i) => { if (st[v.id]) insV.run(v.id, v.label, v.kind, v.fy, v.lastActual ?? null, st[v.id][0], st[v.id][1], v.id === "WF" ? 7 : i); });
  const insS = db.prepare("INSERT INTO submission VALUES (?,?,?,?,?)");
  const sub: Record<string, string> = { CLD: "Submitted", SUP: "Approved", PSV: "Submitted", FSL: "Draft", SEN: "Submitted", CSM: "Approved", MKT: "Draft", PAR: "Submitted", ENG: "Submitted", AIE: "Draft", EIN: "Approved", PRD: "Submitted", FIN: "Approved", LGL: "Draft", PPL: "Submitted", ITS: "Approved" };
  for (const d of DEPARTMENTS) insS.run("WF", d.id, sub[d.id], "2026-08-07T15:00:00Z", null);
  const insC = db.prepare("INSERT INTO commentary (cmp, period, mode, node, draft, final, status, feedback, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)");
  insC.run("ACT|FC_JUN26", "2026-06", "month", "dept:MKT", "", "Summit came in $1.8M under forecast on lower AV production costs; no impact to FY.", "accepted", "up", "2026-07-08T16:00:00Z", "2026-07-08T16:10:00Z");
  insC.run("ACT|FC_JUN26", "2026-06", "month", "dept:CLD", "", "Hosting $3.1M over forecast, in line with consumption beat in Compute; gross margin unchanged.", "accepted", "up", "2026-07-08T16:20:00Z", "2026-07-08T16:25:00Z");
  const insA = db.prepare("INSERT INTO audit (ts, module, action, detail) VALUES (?,?,?,?)");
  insA.run("2026-07-15T22:00:00Z", "Workflow", "Locked version", "Jul Forecast locked and published to Snowflake tables");
  insA.run("2026-08-06T18:00:00Z", "Data", "Actuals loaded", "Workday GL July actuals loaded (preliminary close)");
  insA.run("2026-08-07T15:30:00Z", "Workflow", "Working forecast opened", "Aug cycle working forecast seeded from Jul Forecast + July actuals");
  const insSc = db.prepare("INSERT INTO scenario (name, base, levers, created_at) VALUES (?,?,?,?)");
  insSc.run("AI upside", "WF", JSON.stringify({ consumption: 0, ai: 0.04, hiring: 1, cloudCost: 0.02, marketing: 0 }), "2026-08-07T16:00:00Z");
  insSc.run("Consumption slowdown", "WF", JSON.stringify({ consumption: -0.01, ai: 0, hiring: 0.8, cloudCost: 0, marketing: -0.1 }), "2026-08-07T16:05:00Z");
}

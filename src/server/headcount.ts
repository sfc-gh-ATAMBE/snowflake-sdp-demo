// Headcount Studio: roster-driven headcount cost model. The system proposes
// assumptions from roster history; approved assumptions + open reqs drive the
// headcount rows (salaries, benefits, SBC, commissions) of the working forecast.
import { all, one, run, tx, audit, placeholders } from "./db.ts";
import { COST_CENTERS, DEPARTMENTS, CLOSE_MONTH, fyMonths, addMonths, label, type Scope, ccsInScope, monthLabel } from "../lib/dims.ts";

const HC_CATS = ["SAL", "BEN", "SBC", "COM"];
const FC = fyMonths(27).filter(m => m > CLOSE_MONTH);
const daysIn = (m: string) => new Date(Number(m.slice(0, 4)), Number(m.slice(5)), 0).getDate();
const LEVEL_BASE: Record<string, number> = { IC1: 110e3, IC2: 135e3, IC3: 165e3, IC4: 205e3, IC5: 255e3, IC6: 320e3, M1: 230e3, M2: 290e3, M3: 360e3, M4: 450e3 };
const LOC: Record<string, number> = { US01: 1, UK01: 0.78, NL01: 0.74, AU01: 0.8, JP01: 0.7 };
const FAMILY: Record<string, string> = { CLD: "SRE", SUP: "SUP", PSV: "PSC", FSL: "AE", SEN: "SE", CSM: "CSM", MKT: "MKT", PAR: "PTR", ENG: "SWE", AIE: "MLE", EIN: "SWE", PRD: "PM", FIN: "FIN", LGL: "LGL", PPL: "PPL", ITS: "ITE" };

type Assumption = { dept: string; key: string; value: number; proposed: number; rationale: string; status: string };
type Req = { req_id: string; cc: string; entity: string; level: string; job_code: string; start_month: string; start_day: number; orig_start: string; base: number; source: string; status: string };

function assumptions(): Map<string, Assumption> {
  return new Map(all<Assumption>("SELECT * FROM hc_assumption").map(a => [`${a.dept}|${a.key}`, a]));
}
const deptOfCc = (cc: string) => COST_CENTERS.find(c => c.id === cc)!.dept;

// Raw (unloaded) monthly base cost for a cost center over forecast months.
function rawCost(cc: string, A: Map<string, Assumption>, reqs: Req[], baseline = false): number[] {
  const dept = deptOfCc(cc);
  // Baseline = assumptions the working forecast was built on (9% attrition, no start lag).
  const attr = baseline ? 0.09 : A.get(`${dept}|attrition`)?.value ?? 0.09;
  const lag = baseline ? 0 : A.get(`${dept}|start_lag`)?.status === "approved" ? (A.get(`${dept}|start_lag`)?.value ?? 0) : 0;
  const roster = one<{ s: number }>("SELECT SUM(base) s FROM employee WHERE cc = ? AND hire_month <= ? AND (term_month IS NULL OR term_month > ?)", cc, CLOSE_MONTH, CLOSE_MONTH)?.s ?? 0;
  return FC.map((m, k) => {
    let c = roster / 12 * Math.pow(1 - attr / 12, k + 1);
    for (const r of reqs) {
      if (r.cc !== cc || r.status === "cancelled") continue;
      const start = r.source === "plan" ? addMonths(r.start_month, lag) : r.start_month;
      if (start > m) continue;
      const pro = start === m ? (daysIn(m) - (r.start_day || 1) + 1) / daysIn(m) : 1;
      c += r.base / 12 * pro;
    }
    return c;
  });
}

// Calibrate once per seed so the unchanged model reproduces the working forecast exactly.
function ensureCalibration() {
  if (one("SELECT 1 x FROM hc_calib LIMIT 1")) return;
  const A = assumptions(); const reqs = all<Req>("SELECT * FROM tbh");
  tx(() => {
    for (const c of COST_CENTERS) {
      const raw = rawCost(c.id, A, reqs, true);
      FC.forEach((m, i) => {
        const cells = all<{ cat: string; amount: number }>(`SELECT cat, amount FROM fact_opex WHERE version = 'WF' AND cc = ? AND month = ? AND cat IN (${placeholders(HC_CATS.length)})`, c.id, m, ...HC_CATS);
        const tot = cells.reduce((s, x) => s + x.amount, 0);
        const shares = Object.fromEntries(cells.map(x => [x.cat, tot ? x.amount / tot : 0]));
        run("INSERT OR REPLACE INTO hc_calib VALUES (?,?,?,?)", c.id, m, raw[i] ? tot / raw[i] : 0, JSON.stringify(shares));
      });
    }
  });
}

function modelCost(ccs: string[]) {
  ensureCalibration();
  const A = assumptions(); const reqs = all<Req>("SELECT * FROM tbh");
  const calib = new Map(all<{ cc: string; month: string; factor: number; shares: string }>("SELECT * FROM hc_calib").map(r => [`${r.cc}|${r.month}`, r]));
  const out = new Map<string, number[]>();
  for (const cc of ccs) out.set(cc, rawCost(cc, A, reqs).map((v, i) => v * (calib.get(`${cc}|${FC[i]}`)?.factor ?? 0)));
  return { out, calib };
}

function currentHcCost(ccs: string[]) {
  const rows = all<{ cc: string; month: string; v: number }>(`SELECT cc, month, SUM(amount) v FROM fact_opex WHERE version = 'WF' AND cc IN (${placeholders(ccs.length)}) AND month IN (${placeholders(FC.length)}) AND cat IN (${placeholders(HC_CATS.length)}) GROUP BY cc, month`, ...ccs, ...FC, ...HC_CATS);
  const m = new Map<string, number[]>(); for (const cc of ccs) m.set(cc, FC.map(() => 0));
  for (const r of rows) m.get(r.cc)![FC.indexOf(r.month)] = r.v;
  return m;
}

const activeAt = (m: string, ccs: string[]) => one<{ n: number }>(`SELECT COUNT(*) n FROM employee WHERE cc IN (${placeholders(ccs.length)}) AND hire_month <= ? AND (term_month IS NULL OR term_month > ?)`, ...ccs, m, m)!.n;

export function studio(scope: Scope) {
  const ccs = ccsInScope(scope);
  const A = assumptions();
  const { out: model } = modelCost(ccs);
  const cur = currentHcCost(ccs);
  const reqs = all<Req>(`SELECT * FROM tbh WHERE cc IN (${placeholders(ccs.length)}) AND status != 'cancelled' ORDER BY start_month, req_id`, ...ccs);
  const depts = DEPARTMENTS.filter(d => ccs.some(c => deptOfCc(c) === d.id)).map(d => {
    const dc = ccs.filter(c => deptOfCc(c) === d.id);
    const now = activeAt(CLOSE_MONTH, dc), yearAgo = activeAt(addMonths(CLOSE_MONTH, -12), dc);
    const attr = A.get(`${d.id}|attrition`)?.value ?? 0.09;
    const open = reqs.filter(r => dc.includes(r.cc)).length;
    const fyEnd = Math.round(now * Math.pow(1 - attr / 12, FC.length) + open);
    const sum = (m: Map<string, number[]>) => dc.reduce((s, c) => s + (m.get(c) ?? []).reduce((a, b) => a + b, 0), 0);
    return { dept: d.id, label: d.label, now, yearAgo, open, fyEnd, currentCost: sum(cur), modelCost: sum(model) };
  });
  const levels = all<{ cc: string; level: string; n: number }>(`SELECT cc, level, COUNT(*) n FROM employee WHERE cc IN (${placeholders(ccs.length)}) AND hire_month <= ? AND (term_month IS NULL OR term_month > ?) GROUP BY cc, level`, ...ccs, CLOSE_MONTH, CLOSE_MONTH)
    .reduce((acc, r) => { const d = deptOfCc(r.cc); const k = `${d}|${r.level}`; acc[k] = (acc[k] ?? 0) + r.n; return acc; }, {} as Record<string, number>);
  const monthlyHc = Array.from({ length: 12 }, (_, i) => addMonths(CLOSE_MONTH, i - 11)).map(m => ({ month: m, hc: activeAt(m, ccs) }));
  return {
    closeMonth: CLOSE_MONTH, forecastMonths: FC, depts,
    assumptions: [...A.values()].filter(a => depts.some(d => d.dept === a.dept)).map(a => ({ ...a, deptLabel: label.dept(a.dept) })),
    reqs: reqs.map(r => ({ ...r, ccLabel: label.cc(r.cc), slipped: r.orig_start < r.start_month })),
    levels, monthlyHc,
  };
}

export function setAssumption(dept: string, key: string, action: "approve" | "reject" | "edit", value?: number) {
  const a = one<Assumption>("SELECT * FROM hc_assumption WHERE dept = ? AND key = ?", dept, key);
  if (!a) throw new Error("Unknown assumption");
  if (action === "approve") run("UPDATE hc_assumption SET value = proposed, status = 'approved' WHERE dept = ? AND key = ?", dept, key);
  else if (action === "reject") run("UPDATE hc_assumption SET status = 'rejected' WHERE dept = ? AND key = ?", dept, key);
  else {
    if (value == null || !Number.isFinite(value) || value < 0 || value > (key === "start_lag" ? 6 : 0.5)) throw new Error("Value out of range");
    run("UPDATE hc_assumption SET value = ?, status = 'approved' WHERE dept = ? AND key = ?", value, dept, key);
  }
  audit("Headcount", `Assumption ${action}`, `${label.dept(dept)} ${key}${action !== "reject" ? ` = ${action === "approve" ? a.proposed : value}` : ""}`);
}

export function addReq(r: { cc: string; level: string; job_code?: string; start_month: string; start_day?: number; base?: number }, scope: Scope) {
  if (!ccsInScope(scope).includes(r.cc)) throw new Error(`Cost center ${r.cc} is outside your view scope`);
  if (!LEVEL_BASE[r.level]) throw new Error(`Unknown level ${r.level}`);
  if (!FC.includes(r.start_month)) throw new Error(`Start month must be between ${monthLabel(FC[0])} and ${monthLabel(FC[FC.length - 1])}`);
  const cc = COST_CENTERS.find(c => c.id === r.cc)!;
  const id = `R${(one<{ n: number }>("SELECT COUNT(*) n FROM tbh")!.n + 60000)}`;
  const base = r.base ?? Math.round(LEVEL_BASE[r.level] * LOC[cc.entity] / 100) * 100;
  const day = Math.min(Math.max(r.start_day ?? 1, 1), daysIn(r.start_month));
  run("INSERT INTO tbh VALUES (?,?,?,?,?,?,?,?,?,?,?)", id, cc.id, cc.entity, r.level, r.job_code || `${FAMILY[cc.dept]}-${r.level}`, r.start_month, day, r.start_month, base, "manual", "approved");
  audit("Headcount", "Req added", `${id} ${r.job_code || `${FAMILY[cc.dept]}-${r.level}`} in ${cc.id}, start ${dayLabel(r.start_month, day)}`);
  return id;
}
export function updateReq(id: string, patch: { start_month?: string; status?: string }, scope: Scope) {
  const r = one<Req>("SELECT * FROM tbh WHERE req_id = ?", id);
  if (!r) throw new Error("Unknown req");
  if (!ccsInScope(scope).includes(r.cc)) throw new Error("Req is outside your view scope");
  if (patch.start_month) { if (!FC.includes(patch.start_month)) throw new Error("Start month must be a forecast month"); run("UPDATE tbh SET start_month = ?, source = 'manual' WHERE req_id = ?", patch.start_month, id); }
  if (patch.status) { if (!["approved", "cancelled"].includes(patch.status)) throw new Error("Bad status"); run("UPDATE tbh SET status = ? WHERE req_id = ?", patch.status, id); }
  audit("Headcount", "Req updated", `${id} ${patch.start_month ? `start ${monthLabel(patch.start_month)}` : ""}${patch.status === "cancelled" ? "cancelled" : ""}`);
}

export function impact(scope: Scope) {
  const ccs = ccsInScope(scope);
  const { out } = modelCost(ccs); const cur = currentHcCost(ccs);
  return ccs.map(cc => ({ cc, current: cur.get(cc)!.reduce((a, b) => a + b, 0), model: out.get(cc)!.reduce((a, b) => a + b, 0) })).filter(r => Math.abs(r.model - r.current) >= 1000);
}

export function applyToForecast(scope: Scope) {
  const v = one<{ status: string }>("SELECT status FROM version WHERE id = 'WF'");
  if (v?.status === "Locked") throw new Error("Working forecast is locked");
  const ccs = ccsInScope(scope).filter(cc => one<{ status: string }>("SELECT status FROM submission WHERE version = 'WF' AND dept = ?", deptOfCc(cc))?.status !== "Approved");
  const { out, calib } = modelCost(ccs);
  let delta = 0, cells = 0;
  tx(() => {
    for (const cc of ccs) FC.forEach((m, i) => {
      const shares = JSON.parse(calib.get(`${cc}|${m}`)?.shares ?? "{}") as Record<string, number>;
      for (const [cat, sh] of Object.entries(shares)) {
        const before = one<{ amount: number }>("SELECT amount FROM fact_opex WHERE version = 'WF' AND cc = ? AND month = ? AND cat = ?", cc, m, cat)?.amount ?? 0;
        const after = Math.round(out.get(cc)![i] * sh);
        if (Math.abs(after - before) < 1) continue;
        run("UPDATE fact_opex SET amount = ? WHERE version = 'WF' AND cc = ? AND month = ? AND cat = ?", after, cc, m, cat);
        delta += after - before; cells++;
      }
    });
    audit("Headcount", "Applied to working forecast", `${cells} headcount cells updated; net ${delta >= 0 ? "+" : "-"}$${(Math.abs(delta) / 1e6).toFixed(2)}M FY27`);
  });
  return { cells, delta, skippedApproved: ccsInScope(scope).length - ccs.length };
}

// "add IC4 SWE in 4110 starting Nov 15", "add 3 IC3 in 2200 from Oct", "delay Field Sales reqs by 1 month", "cancel R50012"
const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const MON_RE = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const dayLabel = (m: string, d: number) => `${["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][Number(m.slice(5)) - 1]} ${d}, ${m.slice(0, 4)}`;
const toFc = (name: string) => fyMonths(27).find(m => Number(m.slice(5)) === MONTHS[name.slice(0, 3)]);

export function hcCommand(text: string, scope: Scope, apply: boolean) {
  const t = " " + text.toLowerCase().replace(/\s+/g, " ") + " ";
  const ccCode = t.match(/\b(\d{4})\b/)?.[1];
  const dept = DEPARTMENTS.find(d => t.includes(d.label.toLowerCase()));
  const cancel = t.match(/\b(cancel|remove|close)\b.*?\b(r\d{5})\b/);
  if (cancel) {
    const id = cancel[2].toUpperCase();
    const r = one<Req>("SELECT * FROM tbh WHERE req_id = ?", id);
    if (!r) return { ok: false, interpretation: `No req ${id}` };
    if (apply) updateReq(id, { status: "cancelled" }, scope);
    return { ok: true, interpretation: `Cancel req ${id} (${r.job_code}, ${label.cc(r.cc)}, start ${monthLabel(r.start_month)}).` };
  }
  const add = t.match(/\badd (?:(\d+) )?(?:x )?(?:an? )?(ic[1-6]|m[1-4])\b/);
  if (add) {
    const n = Math.min(Number(add[1] ?? 1), 25); const level = add[2].toUpperCase();
    const cc = ccCode && COST_CENTERS.some(c => c.id === ccCode) ? ccCode : scope.kind === "cc" ? scope.id : undefined;
    if (!cc) return { ok: false, interpretation: "Which cost center? Include a 4-digit cost center, e.g. 4110." };
    const sm = t.match(new RegExp(`(?:start(?:ing)?|from|on|effective)?\\s*${MON_RE}\\b(?:\\s+(\\d{1,2}))?`));
    const month = sm ? toFc(sm[1]) : undefined;
    if (!month || !FC.includes(month)) return { ok: false, interpretation: `Give a start month between ${monthLabel(FC[0])} and ${monthLabel(FC[FC.length - 1])}.` };
    const day = sm?.[2] ? Number(sm[2]) : 1;
    const job = text.match(/\b([A-Z]{2,4}-(?:IC[1-6]|M[1-4]))\b/)?.[1];
    const c = COST_CENTERS.find(x => x.id === cc)!;
    const jc = job ?? `${FAMILY[c.dept]}-${level}`;
    const base = Math.round(LEVEL_BASE[level] * LOC[c.entity] / 100) * 100;
    const interp = `Add ${n} x ${jc} in ${label.cc(cc)} starting ${dayLabel(month, day)}; base $${(base / 1e3).toFixed(0)}K each (level band, ${c.entity}).`;
    if (apply) for (let i = 0; i < n; i++) addReq({ cc, level, job_code: jc, start_month: month, start_day: day }, scope);
    return { ok: true, interpretation: interp };
  }
  const dm = t.match(new RegExp(`\\b(delay|push|move|shift|slip)\\b.*?\\breqs?\\b.*?(?:by (\\d+) months?|to (?:start (?:in )?)?${MON_RE})`));
  if (dm) {
    const m = dm;
    const ccs = ccCode ? [ccCode] : dept ? COST_CENTERS.filter(c => c.dept === dept.id).map(c => c.id) : ccsInScope(scope);
    const inScope = ccs.filter(c => ccsInScope(scope).includes(c));
    const reqs = all<Req>(`SELECT * FROM tbh WHERE status != 'cancelled' AND cc IN (${placeholders(inScope.length || 1)})`, ...(inScope.length ? inScope : [""]));
    const by = m[2] ? Number(m[2]) : undefined; const to = m[3] ? toFc(m[3]) : undefined;
    const moves = reqs.map(r => ({ r, to: by ? addMonths(r.start_month, by) : to! })).filter(x => x.to && x.to !== x.r.start_month && (by ? true : x.r.start_month < x.to));
    const valid = moves.filter(x => FC.includes(x.to)); const beyond = moves.length - valid.length;
    if (apply) tx(() => { for (const x of valid) run("UPDATE tbh SET start_month = ?, source = 'manual' WHERE req_id = ?", x.to, x.r.req_id); audit("Headcount", "Reqs moved", `${valid.length} reqs in ${dept?.label ?? ccCode ?? "scope"} ${by ? `delayed ${by} month(s)` : `moved to ${monthLabel(to!)}`}`); });
    return { ok: valid.length > 0, interpretation: `Move ${valid.length} open reqs in ${dept?.label ?? (ccCode ? label.cc(ccCode) : "your scope")} ${by ? `out by ${by} month(s)` : `to ${monthLabel(to!)}`}${beyond ? `; ${beyond} would move past FY27 and are left unchanged` : ""}.` };
  }
  return { ok: false, interpretation: 'Try "add IC4 in 4110 starting Nov 15", "add 3 IC3 in 2200 from Oct", "delay Field Sales reqs by 1 month" or "cancel R50012".' };
}

// Loaded cost of open reqs over the forecast months (for scenario hiring-pace levers).
export function openReqCost(): number {
  const { calib } = modelCost([]);
  const factors = [...calib.values()].map(c => c.factor).filter(f => f > 0);
  const load = factors.reduce((a, b) => a + b, 0) / (factors.length || 1);
  const reqs = all<Req>("SELECT * FROM tbh WHERE status != 'cancelled'");
  return reqs.reduce((s, r) => s + FC.filter(m => m >= r.start_month).length * r.base / 12 * load, 0);
}

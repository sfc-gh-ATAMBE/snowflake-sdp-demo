// OpEx planning logic: grid reads, cell edits, forecast methods and the
// deterministic chat-edit parser ("set run rate from 1.3M to 1.5M per month").
import { all, one, run, tx, audit, placeholders } from "./db.ts";
import { CATEGORIES, COST_CENTERS, DEPARTMENTS, fyMonths, CLOSE_MONTH, label, type Scope, ccsInScope, monthLabel } from "../lib/dims.ts";
import { isHcCat } from "./queries.ts";

export const WF = "WF";
const FY27 = fyMonths(27);
export const FC_MONTHS = FY27.filter(m => m > CLOSE_MONTH);
export const ACT_MONTHS = FY27.filter(m => m <= CLOSE_MONTH);

export function assertEditable(cc: string, scope: Scope) {
  const v = one<{ status: string }>("SELECT status FROM version WHERE id = ?", WF);
  if (v?.status === "Locked") throw new Error("Working forecast is locked");
  if (!ccsInScope(scope).includes(cc)) throw new Error(`Cost center ${cc} is outside your view scope`);
  const dept = COST_CENTERS.find(c => c.id === cc)?.dept;
  const sub = one<{ status: string }>("SELECT status FROM submission WHERE version = ? AND dept = ?", WF, dept ?? "");
  if (sub?.status === "Approved") throw new Error(`${label.dept(dept!)} forecast is approved; return it to draft in Workflow to edit`);
}

export function grid(scope: Scope, dept?: string) {
  let ccs = ccsInScope(scope);
  if (dept) ccs = ccs.filter(c => COST_CENTERS.find(x => x.id === c)?.dept === dept);
  if (!ccs.length) return { months: FY27, closeMonth: CLOSE_MONTH, rows: [] };
  const ph = placeholders(ccs.length);
  const cells = all<{ cc: string; cat: string; month: string; amount: number }>(`SELECT cc, cat, month, amount FROM fact_opex WHERE version = ? AND cc IN (${ph}) AND month IN (${placeholders(FY27.length)})`, WF, ...ccs, ...FY27);
  const tot = (ver: string) => new Map(all<{ cc: string; cat: string; v: number }>(`SELECT cc, cat, SUM(amount) v FROM fact_opex WHERE version = ? AND cc IN (${ph}) AND month IN (${placeholders(FY27.length)}) GROUP BY cc, cat`, ver, ...ccs, ...FY27).map(r => [`${r.cc}|${r.cat}`, r.v]));
  const plan = tot("PLAN_FY27"), jul = tot("FC_JUL26");
  const methods = new Map(all<{ cc: string; cat: string; method: string; param: number | null }>(`SELECT cc, cat, method, param FROM opex_method WHERE version = ? AND cc IN (${ph})`, WF, ...ccs).map(r => [`${r.cc}|${r.cat}`, r]));
  const rows = new Map<string, { cc: string; cat: string; values: number[] }>();
  for (const c of cells) {
    const k = `${c.cc}|${c.cat}`;
    if (!rows.has(k)) rows.set(k, { cc: c.cc, cat: c.cat, values: Array(12).fill(0) });
    rows.get(k)!.values[FY27.indexOf(c.month)] = c.amount;
  }
  const catOrder = CATEGORIES.map(c => c.id);
  return {
    months: FY27, closeMonth: CLOSE_MONTH,
    rows: [...rows.values()].sort((a, b) => a.cc.localeCompare(b.cc) || catOrder.indexOf(a.cat) - catOrder.indexOf(b.cat)).map(r => ({
      ...r, ccLabel: label.cc(r.cc), dept: COST_CENTERS.find(c => c.id === r.cc)!.dept, catLabel: label.cat(r.cat), hc: isHcCat(r.cat),
      plan: plan.get(`${r.cc}|${r.cat}`) ?? 0, julFcst: jul.get(`${r.cc}|${r.cat}`) ?? 0,
      method: methods.get(`${r.cc}|${r.cat}`)?.method ?? "manual", param: methods.get(`${r.cc}|${r.cat}`)?.param ?? null,
    })),
  };
}

export type CellChange = { cc: string; cat: string; month: string; before: number; after: number };

export function applyChanges(changes: CellChange[], scope: Scope, source: string) {
  for (const c of changes) {
    assertEditable(c.cc, scope);
    if (!FC_MONTHS.includes(c.month)) throw new Error(`${monthLabel(c.month)} is an actuals month and cannot be edited`);
    if (!Number.isFinite(c.after)) throw new Error("Invalid amount");
  }
  tx(() => {
    for (const c of changes) run("INSERT INTO fact_opex (version, month, cc, cat, amount) VALUES (?,?,?,?,?) ON CONFLICT(version, month, cc, cat) DO UPDATE SET amount = excluded.amount", WF, c.month, c.cc, c.cat, Math.round(c.after));
    const delta = changes.reduce((s, c) => s + c.after - c.before, 0);
    const ccs = [...new Set(changes.map(c => c.cc))];
    audit("OpEx", source, `${changes.length} cell(s) in ${ccs.slice(0, 3).join(", ")}${ccs.length > 3 ? "..." : ""}; net ${delta >= 0 ? "+" : "-"}$${(Math.abs(delta) / 1e6).toFixed(2)}M`);
  });
}

function current(cc: string, cat: string, months: string[]) {
  return new Map(all<{ month: string; amount: number }>(`SELECT month, amount FROM fact_opex WHERE version = ? AND cc = ? AND cat = ? AND month IN (${placeholders(months.length)})`, WF, cc, cat, ...months).map(r => [r.month, r.amount]));
}

// ---- Forecast methods ----------------------------------------------------
export function methodPreview(cc: string, cat: string, method: string, param: number | null): { changes: CellChange[]; param: number | null; note: string } {
  const cur = current(cc, cat, FY27);
  const act = ACT_MONTHS.map(m => cur.get(m) ?? 0);
  let target: number[] = FC_MONTHS.map(m => cur.get(m) ?? 0); let note = "No change"; let p = param;
  if (method === "runrate") {
    const rr = act.slice(-3).reduce((a, b) => a + b, 0) / 3; target = FC_MONTHS.map(() => rr);
    note = `Run-rate of last 3 actual months: $${(rr / 1e6).toFixed(2)}M per month`;
  } else if (method === "trend") {
    const ys = act.slice(-6); const n = ys.length; const xm = (n - 1) / 2; const ym = ys.reduce((a, b) => a + b, 0) / n;
    const slope = ys.reduce((s, y, i) => s + (i - xm) * (y - ym), 0) / ys.reduce((s, _, i) => s + (i - xm) ** 2, 0);
    target = FC_MONTHS.map((_, i) => Math.max(0, ym + slope * (n - xm + i)));
    note = `Linear trend on last 6 actual months: ${slope >= 0 ? "+" : "-"}$${(Math.abs(slope) / 1e6).toFixed(2)}M per month`;
  } else if (method === "driver") {
    const rev = new Map(all<{ month: string; v: number }>(`SELECT month, SUM(revenue) v FROM fact_revenue WHERE version = ? AND month IN (${placeholders(FY27.length)}) GROUP BY month`, WF, ...FY27).map(r => [r.month, r.v]));
    if (p == null || !Number.isFinite(p) || p <= 0) {
      const last3 = ACT_MONTHS.slice(-3);
      p = last3.reduce((s, m) => s + (cur.get(m) ?? 0), 0) / last3.reduce((s, m) => s + (rev.get(m) ?? 0), 0);
    }
    target = FC_MONTHS.map(m => (rev.get(m) ?? 0) * p!);
    note = `${(p * 100).toFixed(2)}% of product revenue (working forecast)`;
  }
  const changes = FC_MONTHS.map((m, i) => ({ cc, cat, month: m, before: cur.get(m) ?? 0, after: Math.round(target[i]) })).filter(c => Math.abs(c.after - c.before) >= 1);
  return { changes, param: p, note };
}

export function setMethod(cc: string, cat: string, method: string, param: number | null, scope: Scope) {
  if (!["manual", "runrate", "trend", "driver"].includes(method)) throw new Error("Unknown method");
  if (isHcCat(cat)) throw new Error("Headcount rows are driven by Headcount Studio");
  assertEditable(cc, scope);
  const { changes, param: p, note } = methodPreview(cc, cat, method, param);
  if (changes.length) applyChanges(changes, scope, `Method: ${method}`);
  run("INSERT INTO opex_method VALUES (?,?,?,?,?) ON CONFLICT(version, cc, cat) DO UPDATE SET method = excluded.method, param = excluded.param", WF, cc, cat, method, p);
  return { note, changed: changes.length };
}

// ---- Chat edit parser ----------------------------------------------------
const CAT_SYNONYMS: [RegExp, string][] = [
  [/\b(cloud hosting|hosting|cloud spend|cloud|gpu|compute spend)\b/, "HST"],
  [/\b(contractors?|outsourc\w*|consultants?)\b/, "CON"],
  [/\b(t&e|t and e|travel|entertainment)\b/, "TNE"],
  [/\b(events?|summit|conferences?)\b/, "EVT"],
  [/\b(marketing programs?|campaigns?|demand gen\w*|media)\b/, "MKP"],
  [/\b(software|saas|subscriptions?|licen[cs]es?)\b/, "SWS"],
  [/\b(professional fees|legal fees|audit fees|advisory)\b/, "PFE"],
  [/\b(recruit\w*|agency fees)\b/, "REC"],
  [/\b(facilities|rent|office)\b/, "FAC"],
  [/\b(depreciation|amortization|d&a)\b/, "DNA"],
  [/\b(salar\w*|wages|payroll|benefits|commissions?|stock comp\w*|sbc|headcount)\b/, "HC"],
];
const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const toMonth = (name: string) => FY27.find(m => Number(m.slice(5)) === MONTHS[name.slice(0, 3)]);

function parseAmount(s: string): number | null {
  const m = s.match(/^\$?([\d,]*\.?\d+)\s*(mm|m|million|k|thousand|b|billion)?$/);
  if (!m) return null;
  const n = parseFloat(m[1].replace(/,/g, "")); const u = m[2] ?? "";
  return n * (u.startsWith("b") ? 1e9 : u.startsWith("m") ? 1e6 : u.startsWith("k") || u === "thousand" ? 1e3 : 1);
}
const AMT = String.raw`\$?[\d,]*\.?\d+\s*(?:mm|million|thousand|billion|m|k|b)?\b`;

export type CommandResult = { ok: boolean; interpretation: string; changes: CellChange[]; warnings: string[] };

export function parseCommand(text: string, scope: Scope): CommandResult {
  const t = " " + text.toLowerCase().replace(/[’']/g, "").replace(/\s+/g, " ") + " ";
  const warnings: string[] = [];
  // Category
  let cat: string | undefined;
  for (const c of CATEGORIES) if (t.includes(c.label.toLowerCase())) { cat = c.id; break; }
  if (!cat) for (const [re, id] of CAT_SYNONYMS) if (re.test(t)) { cat = id; break; }
  if (cat === "HC") return { ok: false, interpretation: "Headcount costs are planned in Headcount Studio.", changes: [], warnings: ["Use Headcount Studio to add reqs or change attrition; it updates these rows."] };
  if (!cat) return { ok: false, interpretation: "I could not tell which spend category to change.", changes: [], warnings: ["Name a category, for example cloud hosting, contractors, T&E, events or software."] };
  // Cost centers
  let ccs: string[] = [];
  const code = t.match(/\b(\d{4})\b/);
  if (code && COST_CENTERS.some(c => c.id === code[1])) ccs = [code[1]];
  if (!ccs.length) {
    const d = DEPARTMENTS.find(d => t.includes(d.label.toLowerCase()) || t.includes(` ${d.id.toLowerCase()} `));
    const c = COST_CENTERS.find(c => t.includes(c.label.toLowerCase()));
    if (c) ccs = [c.id]; else if (d) ccs = COST_CENTERS.filter(x => x.dept === d.id).map(x => x.id);
  }
  if (!ccs.length) ccs = ccsInScope(scope);
  ccs = ccs.filter(c => ccsInScope(scope).includes(c));
  const ph = placeholders(ccs.length || 1);
  const withCat = ccs.length ? all<{ cc: string }>(`SELECT DISTINCT cc FROM fact_opex WHERE version = ? AND cat = ? AND cc IN (${ph})`, WF, cat, ...ccs).map(r => r.cc) : [];
  if (!withCat.length) return { ok: false, interpretation: `No ${label.cat(cat)} spend found in your scope for that cost center.`, changes: [], warnings: [] };
  ccs = withCat;
  // Months
  let months = FC_MONTHS;
  const inM = t.match(/\bin (jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/);
  const fromM = t.match(/\b(?:from|starting|beginning|effective|after) (?:in )?(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/);
  if (inM) { const m = toMonth(inM[1]); months = m ? [m] : []; }
  else if (fromM) { const m = toMonth(fromM[1]); months = m ? FC_MONTHS.filter(x => x >= m) : []; }
  const lockedAsk = months.length === 0 || (inM && !FC_MONTHS.includes(toMonth(inM[1]) ?? ""));
  if (lockedAsk) return { ok: false, interpretation: "That month is already actualized and cannot be changed.", changes: [], warnings: [`Forecast months open for edit: ${monthLabel(FC_MONTHS[0])} to ${monthLabel(FC_MONTHS[FC_MONTHS.length - 1])}.`] };
  months = months.filter(m => FC_MONTHS.includes(m));

  const cur = new Map(all<{ cc: string; month: string; amount: number }>(`SELECT cc, month, amount FROM fact_opex WHERE version = ? AND cat = ? AND cc IN (${placeholders(ccs.length)}) AND month IN (${placeholders(months.length)})`, WF, cat, ...ccs, ...months).map(r => [`${r.cc}|${r.month}`, r.amount]));
  const monthTotal = (m: string) => ccs.reduce((s, c) => s + (cur.get(`${c}|${m}`) ?? 0), 0);
  const avgMonthly = months.reduce((s, m) => s + monthTotal(m), 0) / months.length;
  const scope_ = `${label.cat(cat)} in ${ccs.length === 1 ? label.cc(ccs[0]) : `${ccs.length} cost centers`}, ${monthLabel(months[0])}${months.length > 1 ? ` to ${monthLabel(months[months.length - 1])}` : ""}`;
  const changes: CellChange[] = [];
  const setMonthTotal = (m: string, target: number) => {
    const mt = monthTotal(m);
    for (const c of ccs) { const b = cur.get(`${c}|${m}`) ?? 0; const share = mt ? b / mt : 1 / ccs.length; changes.push({ cc: c, cat, month: m, before: b, after: Math.round(target * share) }); }
  };

  const pct = t.match(/(increase|raise|up|grow|add|cut|reduce|decrease|lower|down|trim)\w*[^%]*?(\d+(?:\.\d+)?)\s*(%|percent)/);
  const fromTo = t.match(new RegExp(`from (${AMT}) to (${AMT})`));
  const toAmt = t.match(new RegExp(`(?:to|at|=) (${AMT})(?: per month| a month| monthly| /mo| per mo)?`));
  const addAmt = t.match(new RegExp(`(add|increase by|reduce by|cut by|lower by|decrease by|remove) (${AMT})`));
  let interpretation = "";
  if (pct) {
    const f = (/(cut|reduce|decrease|lower|down|trim)/.test(pct[1]) ? -1 : 1) * parseFloat(pct[2]) / 100;
    for (const m of months) for (const c of ccs) { const b = cur.get(`${c}|${m}`) ?? 0; changes.push({ cc: c, cat, month: m, before: b, after: Math.round(b * (1 + f)) }); }
    interpretation = `${f >= 0 ? "Increase" : "Reduce"} ${scope_} by ${Math.abs(f * 100)}%.`;
  } else if (fromTo) {
    const from = parseAmount(fromTo[1].trim())!, to = parseAmount(fromTo[2].trim())!;
    if (Math.abs(avgMonthly - from) / from > 0.15) warnings.push(`Current run rate is $${(avgMonthly / 1e6).toFixed(2)}M per month, not $${(from / 1e6).toFixed(2)}M. Applying the new target anyway.`);
    for (const m of months) setMonthTotal(m, to);
    interpretation = `Set ${scope_} to $${(to / 1e6).toFixed(2)}M per month (currently averaging $${(avgMonthly / 1e6).toFixed(2)}M).`;
  } else if (addAmt) {
    const a = parseAmount(addAmt[2].trim())! * (/(reduce|cut|lower|decrease|remove)/.test(addAmt[1]) ? -1 : 1);
    const per = /per month|a month|monthly|each month/.test(t) || months.length === 1 ? a : a / months.length;
    for (const m of months) setMonthTotal(m, monthTotal(m) + per);
    interpretation = `${a >= 0 ? "Add" : "Remove"} $${(Math.abs(per) / 1e6).toFixed(2)}M per month to ${scope_}${per !== a ? ` ($${(Math.abs(a) / 1e6).toFixed(2)}M total)` : ""}.`;
  } else if (toAmt) {
    const to = parseAmount(toAmt[1].trim())!;
    for (const m of months) setMonthTotal(m, to);
    interpretation = `Set ${scope_} to $${(to / 1e6).toFixed(2)}M per month (currently averaging $${(avgMonthly / 1e6).toFixed(2)}M).`;
  } else {
    return { ok: false, interpretation: `Found ${scope_}, but not what to change.`, changes: [], warnings: ['Try "set ... to 1.5M per month", "from 1.3M to 1.5M", "increase ... 10% from Oct" or "add 500K in Nov".'] };
  }
  for (const c of new Set(changes.map(c => c.cc))) { try { assertEditable(c, scope); } catch (e) { warnings.push((e as Error).message); } }
  return { ok: warnings.every(w => !/locked|outside|approved/.test(w)), interpretation, changes: changes.filter(c => Math.abs(c.after - c.before) >= 1), warnings };
}

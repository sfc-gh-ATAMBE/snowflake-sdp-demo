// Shared server-side aggregations over the local store.
import { all, placeholders } from "./db.ts";
import { COST_CENTERS, DEPARTMENTS, CATEGORIES, fyMonths, type FunctionId, type Scope, ccsInScope } from "../lib/dims.ts";

export const FN_OF_CC: Record<string, FunctionId> = Object.fromEntries(COST_CENTERS.map(c => [c.id, DEPARTMENTS.find(d => d.id === c.dept)!.fn]));
export const DEPT_OF_CC: Record<string, string> = Object.fromEntries(COST_CENTERS.map(c => [c.id, c.dept]));

export function opexCells(version: string, months: string[], ccs?: string[]) {
  const ccList = ccs ?? COST_CENTERS.map(c => c.id);
  return all<{ month: string; cc: string; cat: string; amount: number }>(
    `SELECT month, cc, cat, amount FROM fact_opex WHERE version = ? AND month IN (${placeholders(months.length)}) AND cc IN (${placeholders(ccList.length)})`,
    version, ...months, ...ccList);
}

export function revenueByMonth(version: string, months: string[], f: { product?: string; segment?: string; entity?: string } = {}) {
  const where: string[] = []; const p: string[] = [];
  if (f.product) { where.push("product = ?"); p.push(f.product); }
  if (f.segment) { where.push("segment = ?"); p.push(f.segment); }
  if (f.entity) { where.push("entity = ?"); p.push(f.entity); }
  return all<{ month: string; product: string; units: number; revenue: number }>(
    `SELECT month, product, SUM(units) units, SUM(revenue) revenue FROM fact_revenue WHERE version = ? AND month IN (${placeholders(months.length)}) ${where.map(w => "AND " + w).join(" ")} GROUP BY month, product ORDER BY month`,
    version, ...months, ...p);
}

export type PnlLine = "product_rev" | "ps_rev" | "revenue" | "COR" | "gross_profit" | "SM" | "RD" | "GA" | "opex" | "op_income";
export const PNL_LINES: { id: PnlLine; label: string; bold?: boolean; cost?: boolean }[] = [
  { id: "product_rev", label: "Product revenue" },
  { id: "ps_rev", label: "Professional services & other" },
  { id: "revenue", label: "Total revenue", bold: true },
  { id: "COR", label: "Cost of revenue", cost: true },
  { id: "gross_profit", label: "Gross profit", bold: true },
  { id: "SM", label: "Sales & marketing", cost: true },
  { id: "RD", label: "Research & development", cost: true },
  { id: "GA", label: "General & administrative", cost: true },
  { id: "opex", label: "Total operating expenses", bold: true, cost: true },
  { id: "op_income", label: "Operating income (loss)", bold: true },
];

export function pnlByMonth(version: string, months: string[]): Record<string, Record<PnlLine, number>> {
  const out: Record<string, Record<PnlLine, number>> = {};
  for (const m of months) out[m] = { product_rev: 0, ps_rev: 0, revenue: 0, COR: 0, gross_profit: 0, SM: 0, RD: 0, GA: 0, opex: 0, op_income: 0 };
  const ph = placeholders(months.length);
  for (const r of all<{ month: string; v: number }>(`SELECT month, SUM(revenue) v FROM fact_revenue WHERE version = ? AND month IN (${ph}) GROUP BY month`, version, ...months)) out[r.month].product_rev = r.v;
  for (const r of all<{ month: string; v: number }>(`SELECT month, SUM(amount) v FROM fact_other WHERE version = ? AND line = 'PS_REV' AND month IN (${ph}) GROUP BY month`, version, ...months)) out[r.month].ps_rev = r.v;
  for (const r of all<{ month: string; cc: string; v: number }>(`SELECT month, cc, SUM(amount) v FROM fact_opex WHERE version = ? AND month IN (${ph}) GROUP BY month, cc`, version, ...months)) out[r.month][FN_OF_CC[r.cc]] += r.v;
  for (const m of months) {
    const o = out[m];
    o.revenue = o.product_rev + o.ps_rev; o.gross_profit = o.revenue - o.COR; o.opex = o.SM + o.RD + o.GA; o.op_income = o.gross_profit - o.opex;
  }
  return out;
}

export function sumLines(rows: Record<PnlLine, number>[]): Record<PnlLine, number> {
  const o = { product_rev: 0, ps_rev: 0, revenue: 0, COR: 0, gross_profit: 0, SM: 0, RD: 0, GA: 0, opex: 0, op_income: 0 } as Record<PnlLine, number>;
  for (const r of rows) for (const k of Object.keys(o) as PnlLine[]) o[k] += r[k];
  return o;
}

export function versionMonths(version: string): string[] {
  if (version === "PLAN_FY26") return fyMonths(26);
  if (version === "ACT") return [...fyMonths(25), ...fyMonths(26), ...fyMonths(27).filter(m => m <= "2026-07")];
  return fyMonths(27);
}

export const scopeCcs = (s: Scope) => ccsInScope(s);
export const isHcCat = (cat: string) => CATEGORIES.find(c => c.id === cat)?.kind === "HC";

import { NextResponse } from "next/server";
import { all, one } from "@/server/db";
import { pnlByMonth, sumLines, FN_OF_CC } from "@/server/queries";
import { fyMonths, CLOSE_MONTH, label, FUNCTIONS } from "@/lib/dims";

export const dynamic = "force-dynamic";

export async function GET() {
  const fy27 = fyMonths(27), fy26 = fyMonths(26), fy25 = fyMonths(25);
  const ytd = fy27.filter(m => m <= CLOSE_MONTH);
  const ytdPrior = fy26.slice(0, ytd.length);
  const wf = sumLines(Object.values(pnlByMonth("WF", fy27)));
  const plan = sumLines(Object.values(pnlByMonth("PLAN_FY27", fy27)));
  const jul = sumLines(Object.values(pnlByMonth("FC_JUL26", fy27)));
  const actYtd = sumLines(Object.values(pnlByMonth("ACT", ytd)));
  const actPriorYtd = sumLines(Object.values(pnlByMonth("ACT", ytdPrior)));

  // Quarterly product revenue: actual / working forecast / plan.
  const q = (ver: string, months: string[]) => [0, 1, 2, 3].map(i => months.slice(i * 3, i * 3 + 3)).map(ms => {
    const p = pnlByMonth(ver, ms); return Object.values(p).reduce((s, r) => s + r.product_rev, 0);
  });
  const quarters: { quarter: string; actual: number | null; forecast: number | null; plan: number | null }[] = [];
  const a25 = q("ACT", fy25), a26 = q("ACT", fy26), a27 = q("ACT", fy27), w27 = q("WF", fy27), p27 = q("PLAN_FY27", fy27), p26 = q("PLAN_FY26", fy26);
  a25.forEach((v, i) => quarters.push({ quarter: `Q${i + 1} FY25`, actual: v, forecast: null, plan: null }));
  a26.forEach((v, i) => quarters.push({ quarter: `Q${i + 1} FY26`, actual: v, forecast: null, plan: p26[i] }));
  w27.forEach((v, i) => quarters.push({ quarter: `Q${i + 1} FY27`, actual: i < 2 ? a27[i] : null, forecast: i >= 2 ? v : null, plan: p27[i] }));

  // Headcount now and at FY end (open reqs less trend attrition).
  const hcNow = one<{ n: number }>("SELECT COUNT(*) n FROM employee WHERE hire_month <= ? AND (term_month IS NULL OR term_month > ?)", CLOSE_MONTH, CLOSE_MONTH)!.n;
  const tbh = one<{ n: number }>("SELECT COUNT(*) n FROM tbh WHERE status != 'cancelled'")!.n;
  const hcEnd = Math.round(hcNow * Math.pow(1 - 0.085 / 12, 6) + tbh);

  // Biggest July variances, actual vs Jul forecast.
  const vars = all<{ cc: string; cat: string; a: number; f: number }>(`
    SELECT a.cc, a.cat, a.amount a, COALESCE(f.amount, 0) f FROM fact_opex a
    LEFT JOIN fact_opex f ON f.version = 'FC_JUL26' AND f.month = a.month AND f.cc = a.cc AND f.cat = a.cat
    WHERE a.version = 'ACT' AND a.month = ?`, CLOSE_MONTH)
    .map(r => ({ ...r, v: r.a - r.f })).sort((x, y) => Math.abs(y.v) - Math.abs(x.v)).slice(0, 6)
    .map(r => ({ cc: label.cc(r.cc), cat: label.cat(r.cat), fn: label.fn(FN_OF_CC[r.cc]), actual: r.a, forecast: r.f, variance: r.v }));
  const revJul = pnlByMonth("ACT", [CLOSE_MONTH])[CLOSE_MONTH].product_rev - pnlByMonth("FC_JUL26", [CLOSE_MONTH])[CLOSE_MONTH].product_rev;

  const subs = all<{ status: string; n: number }>("SELECT status, COUNT(*) n FROM submission WHERE version = 'WF' GROUP BY status");
  const fnOpex = FUNCTIONS.map(f => ({ fn: f.label, plan: plan[f.id], forecast: wf[f.id] }));

  return NextResponse.json({
    kpis: {
      fy27ProductRev: wf.product_rev, fy27Plan: plan.product_rev, fy27Jul: jul.product_rev,
      ytdProductRev: actYtd.product_rev, ytdGrowth: actYtd.product_rev / actPriorYtd.product_rev - 1,
      opMarginWf: wf.op_income / wf.revenue, opMarginPlan: plan.op_income / plan.revenue,
      grossMarginWf: wf.gross_profit / wf.revenue, opexPctWf: wf.opex / wf.revenue, opexPctPlan: plan.opex / plan.revenue,
      hcNow, hcEnd, openReqs: tbh,
    },
    quarters, fnOpex, julyVariances: vars, julyRevVariance: revJul,
    submissions: Object.fromEntries(subs.map(s => [s.status, s.n])),
  });
}

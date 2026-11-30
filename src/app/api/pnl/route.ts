import { NextResponse } from "next/server";
import { pnlByMonth, sumLines, PNL_LINES } from "@/server/queries";
import { fyMonths, VERSIONS, CLOSE_MONTH } from "@/lib/dims";

export const dynamic = "force-dynamic";

// Quarterly P&L for a version and fiscal year, with a comparison version.
export async function GET(req: Request) {
  const u = new URL(req.url);
  const fy = Number(u.searchParams.get("fy") || 27);
  if (![25, 26, 27].includes(fy)) return NextResponse.json({ error: "Unknown fiscal year" }, { status: 400 });
  const pick = (id: string | null, d: string) => (id && VERSIONS.some(v => v.id === id) ? id : d);
  const version = pick(u.searchParams.get("version"), fy === 27 ? "WF" : "ACT");
  const compare = pick(u.searchParams.get("compare"), fy === 27 ? "PLAN_FY27" : fy === 26 ? "PLAN_FY26" : "ACT");
  const months = fyMonths(fy);
  const build = (v: string) => {
    const m = pnlByMonth(v, months);
    const q = [0, 1, 2, 3].map(i => sumLines(months.slice(i * 3, i * 3 + 3).map(x => m[x])));
    return { quarters: q, fy: sumLines(Object.values(m)) };
  };
  const quarterStatus = [0, 1, 2, 3].map(i => {
    const ms = months.slice(i * 3, i * 3 + 3);
    return ms.every(m => m <= CLOSE_MONTH) ? "Actual" : ms.some(m => m <= CLOSE_MONTH) ? "Actual + forecast" : "Forecast";
  });
  return NextResponse.json({ fy, version, compare, lines: PNL_LINES, main: build(version), cmp: build(compare), quarterStatus });
}

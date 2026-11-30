import { NextResponse } from "next/server";
import { existingVersions } from "@/server/workflow";
import { all, one } from "@/server/db";
import fs from "node:fs";
import path from "node:path";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const full = new URL(req.url).searchParams.get("full") === "1";
  const versions = existingVersions();
  if (!full) return NextResponse.json({ versions });
  const counts = one("SELECT (SELECT COUNT(*) FROM fact_opex) opex, (SELECT COUNT(*) FROM fact_revenue) revenue, (SELECT COUNT(*) FROM je) je, (SELECT COUNT(*) FROM employee) employees, (SELECT COUNT(*) FROM tbh) reqs, (SELECT COUNT(*) FROM commentary) commentary, (SELECT COUNT(*) FROM audit) audit");
  const meta = Object.fromEntries(all<{ k: string; v: string }>("SELECT k, v FROM meta").map(r => [r.k, r.v]));
  const usage = all<{ cat: string; ccs: number; rows: number }>("SELECT cat, COUNT(DISTINCT cc) ccs, COUNT(*) rows FROM fact_opex WHERE version = 'WF' GROUP BY cat");
  let sources = "";
  try { sources = fs.readFileSync(path.join(process.cwd(), "data", "SOURCES.md"), "utf8"); } catch { sources = "data/SOURCES.md not found"; }
  return NextResponse.json({ versions, counts, meta, usage, sources });
}

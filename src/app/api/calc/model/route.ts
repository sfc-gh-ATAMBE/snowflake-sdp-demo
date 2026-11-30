import { NextRequest, NextResponse } from "next/server";
import { filterWhere, loadModel, rawFilters, valuesByVersion } from "@/lib/calc-studio-data";

// GET /api/calc/model — definitions, accounts and deterministic values for Actuals / Budget / Forecast
export async function GET(req: NextRequest) {
  try {
    const where = filterWhere(rawFilters(req.nextUrl.searchParams));
    const m = await loadModel(where);
    const values = valuesByVersion(m.defs, m.leaf);
    return NextResponse.json({ status: "ok", defs: m.defs, defMeta: m.defMeta, accounts: m.accounts, values, methods: m.methods, counts: m.counts });
  } catch (err: any) {
    return NextResponse.json({ status: "error", message: err.message }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";

// POST /api/audit/summary — Generate AI narrative from audit data via Cortex
export async function POST(req: NextRequest) {
  // In production: calls SNOWFLAKE.CORTEX.COMPLETE to summarize FACT_PLAN_ENTRY_HISTORY
  const summary = {
    generated_at: new Date().toISOString(),
    bullets: [
      "Revenue forecast for {{BU_1_NAME}} Aug'26 increased 4.4% ({{CURRENCY_CODE}} 270M → 282M) over 3 revisions by 2 users.",
      "AI-driven overrides account for 58% of value changes, indicating strong ML adoption in this planning cycle.",
      "COGS inflation signal (+8.2% dairy) was accepted, adding {{CURRENCY_CODE}} 346K to unit cost projections.",
      "Board-approved CapEx increase of {{CURRENCY_CODE}} 4M for Poland expansion was the largest single manual override.",
      "No unauthorized changes detected — all overrides have documented change reasons and proper role attribution."
    ],
    risk_flags: [],
    compliance_status: "GREEN"
  };
  return NextResponse.json(summary);
}

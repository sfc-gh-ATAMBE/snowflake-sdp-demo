import { NextRequest, NextResponse } from "next/server";

// POST /api/targets/save — persist cascade to FACT_TARGET_CASCADE
export async function POST(req: NextRequest) {
  const { nodes, version_id } = await req.json();
  // In production: MERGE INTO {{DB_NAME}}.PUBLIC.FACT_TARGET_CASCADE
  return NextResponse.json({ success: true, saved: nodes?.length || 0, version_id });
}

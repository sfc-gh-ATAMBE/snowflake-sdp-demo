import { NextRequest, NextResponse } from "next/server";

// POST /api/targets/cascade-config — persist cascade dimension order
export async function POST(req: NextRequest) {
  const { version_id, cascade_order } = await req.json();
  // In production: UPDATE FACT_TARGET_CASCADE metadata
  return NextResponse.json({ success: true, cascade_order });
}

import { NextRequest, NextResponse } from "next/server";
import { executeQuery } from "@/lib/snowflake";

export const dynamic = "force-dynamic";
const T = `${process.env.SNOWFLAKE_DATABASE || "{{DB_NAME}}"}.CANVAS.FACT_FRAME_COMMENT`;
const F = `${process.env.SNOWFLAKE_DATABASE || "{{DB_NAME}}"}.CANVAS.DIM_FRAME`;
const ok = (data: unknown) => NextResponse.json({ status: "ok", data });

// GET ?canvas=<id> → all comments on the canvas' frames
export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("canvas");
  if (!id) return ok([]);
  const rows = await executeQuery<any>(`SELECT c.COMMENT_ID, c.FRAME_ID, c.USER_NAME, c.TEXT, c.CREATED_AT, c.RESOLVED FROM ${T} c
    WHERE c.FRAME_ID IN (SELECT FRAME_ID FROM ${F} WHERE CANVAS_ID = ?) ORDER BY c.CREATED_AT`, [id]).catch(() => []);
  return ok(rows.map(r => ({ id: r.COMMENT_ID, frameId: r.FRAME_ID, user: r.USER_NAME, text: r.TEXT, createdAt: r.CREATED_AT, resolved: !!r.RESOLVED })));
}

// POST { frameId, text } | PATCH { id, resolved }
export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  const text = String(b.text || "").trim().slice(0, 2000);
  if (!b.frameId || !text) return NextResponse.json({ status: "error", message: "frameId and text required" }, { status: 400 });
  await executeQuery(`INSERT INTO ${T} (FRAME_ID, TEXT) VALUES (?, ?)`, [String(b.frameId), text]);
  return ok({ frameId: b.frameId });
}
export async function PATCH(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  await executeQuery(`UPDATE ${T} SET RESOLVED = ${b.resolved ? "TRUE" : "FALSE"} WHERE COMMENT_ID = ?`, [String(b.id)]);
  return ok({ id: b.id });
}

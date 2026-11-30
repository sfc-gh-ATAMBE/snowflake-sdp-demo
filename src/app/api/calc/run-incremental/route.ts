import { NextRequest } from "next/server";
import { executeQuery } from "@/lib/snowflake";
import { ok, err, serverErr } from "@/lib/api-envelope";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { versionId, dirtyOnly } = body;

    if (!versionId) {
      return err("INVALID_INPUT", "versionId is required");
    }

    const result = await executeQuery<any>(
      `CALL {{DB_NAME}}.PUBLIC.PROC_CALCULATE_PLAN_V4('${versionId.replace(/'/g, "''")}', ${dirtyOnly ? "TRUE" : "FALSE"})`
    );

    return ok(result);
  } catch (e) {
    return serverErr(e);
  }
}

import { NextRequest } from "next/server";
import { ok, serverErr } from "@/lib/api-envelope";
import { loadAuthContext, loadLockedCells } from "@/lib/auth/session";
import { canWriteCell } from "@/lib/auth/authorization";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { entityId, periodKey, versionId, moduleId } = body;

    const ctx = await loadAuthContext();
    const { lockedPeriods, lockedEntities } = await loadLockedCells();

    const result = canWriteCell(ctx, entityId, periodKey, versionId, moduleId, lockedPeriods, lockedEntities);
    return ok({
      ...result,
      userId: ctx.userId,
      role: ctx.role,
    });
  } catch (e) {
    return serverErr(e);
  }
}

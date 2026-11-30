import { NextResponse } from "next/server";
import { studio, setAssumption, addReq, updateReq, applyToForecast, impact, hcCommand } from "@/server/headcount";
import { parseScope } from "@/lib/dims";
import { one } from "@/server/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const scope = parseScope(new URL(req.url).searchParams.get("scope"));
  return NextResponse.json(studio(scope));
}

export async function POST(req: Request) {
  try {
    const b = await req.json();
    const scope = parseScope(b.scope);
    const mutating = ["assumption", "add-req", "update-req", "apply"].includes(b.action) || (b.action === "command" && b.apply);
    if (mutating && one<{ status: string }>("SELECT status FROM version WHERE id = 'WF'")?.status === "Locked") throw new Error("Working forecast is locked; reopen it in Workflow");
    switch (b.action) {
      case "assumption": setAssumption(b.dept, b.key, b.op, b.value); return NextResponse.json({ ok: true });
      case "add-req": return NextResponse.json({ id: addReq(b.req, scope) });
      case "update-req": updateReq(b.id, b.patch ?? {}, scope); return NextResponse.json({ ok: true });
      case "impact": return NextResponse.json({ rows: impact(scope) });
      case "apply": return NextResponse.json(applyToForecast(scope));
      case "command": return NextResponse.json(hcCommand(String(b.text ?? "").slice(0, 300), scope, !!b.apply));
      default: return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}

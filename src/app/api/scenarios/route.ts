import { NextResponse } from "next/server";
import { runScenario, compareVersions, listScenarios, saveScenario, deleteScenario, DEFAULT_LEVERS } from "@/server/scenarios";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const versions = (u.searchParams.get("compare") || "PLAN_FY27,FC_MAY26,FC_JUL26,WF").split(",");
  return NextResponse.json({ scenarios: listScenarios(), compare: compareVersions(versions), defaults: DEFAULT_LEVERS });
}

export async function POST(req: Request) {
  try {
    const b = await req.json();
    if (b.action === "run") return NextResponse.json(runScenario({ ...DEFAULT_LEVERS, ...b.levers }));
    if (b.action === "save") { saveScenario(String(b.name ?? ""), { ...DEFAULT_LEVERS, ...b.levers }); return NextResponse.json({ ok: true }); }
    if (b.action === "delete") { deleteScenario(Number(b.id)); return NextResponse.json({ ok: true }); }
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}

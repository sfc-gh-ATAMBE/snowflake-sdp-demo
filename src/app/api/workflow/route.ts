import { NextResponse } from "next/server";
import { workflow, transition, lockForecast, reopen } from "@/server/workflow";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(workflow());
}

export async function POST(req: Request) {
  try {
    const b = await req.json();
    if (b.action === "lock") lockForecast(!!b.force);
    else if (b.action === "reopen") reopen();
    else transition(String(b.action), String(b.dept), b.note);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}

import { NextResponse } from "next/server";
import { ask, suggestions } from "@/server/analyst";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ suggestions: suggestions() });
}

export async function POST(req: Request) {
  try {
    const b = await req.json();
    return NextResponse.json(ask(String(b.question ?? "").slice(0, 500)));
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}

import { NextResponse } from "next/server";
import { revenueView, applyDrivers } from "@/server/revenue";
import { one } from "@/server/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const u = new URL(req.url);
  return NextResponse.json(revenueView(u.searchParams.get("segment") || undefined, u.searchParams.get("entity") || undefined));
}

export async function POST(req: Request) {
  try {
    const b = await req.json();
    if (one<{ status: string }>("SELECT status FROM version WHERE id = 'WF'")?.status === "Locked") throw new Error("Working forecast is locked");
    return NextResponse.json(applyDrivers(b.growth ?? {}, b.price ?? {}, !!b.apply));
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}

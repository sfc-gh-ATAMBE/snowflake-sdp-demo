import { NextResponse } from "next/server";
import { table, explain, saveCommentary, reviewPack, journal, parseQuery } from "@/server/bva";
import { parseScope } from "@/lib/dims";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const scope = parseScope(u.searchParams.get("scope"));
  const q = parseQuery(u.searchParams, scope);
  const view = u.searchParams.get("view");
  if (view === "pack") return NextResponse.json({ rows: reviewPack(q) });
  if (view === "je") return NextResponse.json(journal(u.searchParams.get("node") ?? "", q.period, q.mode, scope));
  return NextResponse.json(table(q));
}

export async function POST(req: Request) {
  try {
    const b = await req.json();
    const q = parseQuery(b, parseScope(b.scope));
    if (b.action === "explain") return NextResponse.json(explain(q, String(b.node ?? "")));
    if (b.action === "commentary") { saveCommentary(q, String(b.node), b); return NextResponse.json({ ok: true }); }
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}

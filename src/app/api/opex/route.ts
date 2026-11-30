import { NextResponse } from "next/server";
import { grid, applyChanges, setMethod, methodPreview, parseCommand, FC_MONTHS, assertEditable, type CellChange } from "@/server/opex";
import { parseScope } from "@/lib/dims";
import { one } from "@/server/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const u = new URL(req.url);
  return NextResponse.json(grid(parseScope(u.searchParams.get("scope")), u.searchParams.get("dept") || undefined));
}

// POST { action: "cells" | "method" | "method-preview" | "command", ... }
export async function POST(req: Request) {
  try {
    const b = await req.json();
    const scope = parseScope(b.scope);
    if (b.action === "cells") {
      const edits = (b.edits ?? []) as { cc: string; cat: string; month: string; amount: number }[];
      const changes: CellChange[] = edits.map(e => {
        if (!FC_MONTHS.includes(e.month)) throw new Error("Only forecast months can be edited");
        assertEditable(e.cc, scope);
        const cur = one<{ amount: number }>("SELECT amount FROM fact_opex WHERE version = 'WF' AND month = ? AND cc = ? AND cat = ?", e.month, e.cc, e.cat);
        return { cc: e.cc, cat: e.cat, month: e.month, before: cur?.amount ?? 0, after: Number(e.amount) };
      });
      applyChanges(changes, scope, "Grid edit");
      return NextResponse.json({ ok: true });
    }
    if (b.action === "method-preview") return NextResponse.json(methodPreview(b.cc, b.cat, b.method, b.param ?? null));
    if (b.action === "method") return NextResponse.json(setMethod(b.cc, b.cat, b.method, b.param ?? null, scope));
    if (b.action === "command") {
      const r = parseCommand(String(b.text ?? "").slice(0, 400), scope);
      if (b.apply) {
        if (!r.ok || !r.changes.length) return NextResponse.json({ ...r, applied: false }, { status: 400 });
        applyChanges(r.changes, scope, `Chat edit: "${String(b.text).slice(0, 120)}"`);
        return NextResponse.json({ ...r, applied: true });
      }
      return NextResponse.json(r);
    }
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}

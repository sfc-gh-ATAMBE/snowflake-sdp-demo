import { NextRequest, NextResponse } from "next/server";
import { executeQuery } from "@/lib/snowflake";
import { ANALYST_FALLBACK, ANALYST_SUGGESTIONS, matchAnalystAnswer } from "@/lib/page-content";

// Talk to my data: grounded answers for the demo questions (instant, from page-content.ts),
// otherwise the customer Cortex Agent over the finance semantic view (live NL → SQL).
// Phase 5 creates the agent; override the FQN with SDP_AGENT_FQN.
const AGENT_FQN = process.env.SDP_AGENT_FQN || "{{DB_NAME}}.PUBLIC.FINANCE_AGENT";

async function liveAgent(question: string): Promise<{ text: string; sql?: string } | null> {
  const body = JSON.stringify({ messages: [{ role: "user", content: [{ type: "text", text: question }] }], stream: false });
  const call = executeQuery<{ R: string }>(`SELECT SNOWFLAKE.CORTEX.DATA_AGENT_RUN('${AGENT_FQN}', ?) AS R`, [body])
    .then(rows => {
      const resp = JSON.parse(rows?.[0]?.R || "{}");
      const content: any[] = resp.content || [];
      const text = content.filter(c => c.type === "text").map(c => c.text).join("\n").trim();
      let sql: string | undefined;
      for (const c of content) {
        if (c.type !== "tool_result") continue;
        for (const x of c.tool_result?.content || []) if (x?.json?.sql) sql = x.json.sql;
      }
      return text ? { text, sql } : null;
    })
    .catch(() => null);
  const timeout = new Promise<null>(resolve => setTimeout(() => resolve(null), 45_000));
  return Promise.race([call, timeout]);
}

export async function POST(req: NextRequest) {
  const { question } = await req.json().catch(() => ({ question: "" }));
  const q = String(question || "");
  const grounded = matchAnalystAnswer(q);
  if (grounded) return NextResponse.json({ status: "ok", ...grounded });
  const live = await liveAgent(q);
  if (live) {
    return NextResponse.json({
      status: "ok",
      narrative: live.text,
      highlights: [],
      table: null,
      chartType: null,
      chartData: null,
      sql: live.sql,
      followUps: ANALYST_SUGGESTIONS.slice(0, 3),
    });
  }
  return NextResponse.json({ status: "ok", ...ANALYST_FALLBACK });
}

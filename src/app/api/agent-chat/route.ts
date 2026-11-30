import { NextRequest, NextResponse } from "next/server";
import { DIM_1_LABEL, DIM_2_LABEL, REVENUE_LABEL } from "@/lib/planning-constants";
import { executeQuery } from "@/lib/snowflake";
import { CONFIG } from "@/lib/industry-config-data";

// ═══════════════════════════════════════════════════════════════
// AGENT CHAT — grounded answers first, then the live Cortex Agent.
// Template defaults are derived from the IndustryConfig so every deployment
// renders sensible figures. Phase 4C replaces/extends CHART_RESPONSES and
// TEXT_PATTERNS with the customer storyline (figures from the seeded DB).
// Anything not matched is sent to the Cortex Agent over the semantic view
// (Phase 5 creates it) — see liveAgent(). Override the FQN with SDP_AGENT_FQN.
// ═══════════════════════════════════════════════════════════════
const AGENT_FQN = process.env.SDP_AGENT_FQN || "{{DB_NAME}}.PUBLIC.FINANCE_AGENT";

interface ChatMessage { role: "user" | "agent"; content: string }

interface ChartData {
  chartType: "bar" | "line" | "pie" | "horizontal-bar";
  label: string;
  data: Record<string, unknown>[];
  xKey: string;
  yKey: string;
}

// ─── Config-derived figures ───────────────────────────────────
const F = CONFIG.financials;
const CUR = CONFIG.currency.code;
const FY = CONFIG.fiscalYear.currentYear;
const QF = F.versionMultipliers["reforecast-q3"] ?? 1;
const BUS = CONFIG.dimensions.secondary.values;
const ENTS = CONFIG.dimensions.primary.values;
const big = Math.max(F.baseRevenue, F.targetRevenue) >= 5e9;
const fm = (v: number) => big ? `${CUR} ${(v / 1e9).toFixed(2)}B` : `${CUR} ${(v / 1e6).toFixed(1)}M`;
const unit = big ? "B" : "M";
const scale = (v: number) => Math.round(v / (big ? 1e7 : 1e4)) / 100;
const pct = (a: number, b: number) => (b ? ((a / b - 1) * 100) : 0);
const sgn = (v: number, d = 1) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(d)}`;

const buBud = (bu: string) => F.buRevenues[bu] || 0;
const buFc = (bu: string) => buBud(bu) * (QF + (F.buGrowthDeltas[bu]?.["reforecast-q3"] || 0));
const BU_ROWS = BUS.map(bu => ({ bu, bud: buBud(bu), fc: buFc(bu), cm: 1 - (F.buCogsPct[bu] ?? F.aopCogsPct) }))
  .sort((a, b) => b.bud - a.bud);
const TOT_BUD = BU_ROWS.reduce((s, r) => s + r.bud, 0);
const TOT_FC = BU_ROWS.reduce((s, r) => s + r.fc, 0);
const byGap = [...BU_ROWS].sort((a, b) => (a.fc - a.bud) - (b.fc - b.bud));
const worst = byGap[0];
const bestMargin = [...BU_ROWS].sort((a, b) => b.cm - a.cm)[0];
const thinMargin = [...BU_ROWS].sort((a, b) => a.cm - b.cm)[0];
const ENT_ROWS = ENTS.map(e => ({ e, rev: BUS.reduce((s, bu) => s + buFc(bu) * (F.buEntityShares[bu]?.[e] || 0), 0) }))
  .sort((a, b) => b.rev - a.rev);
const EBITDA_PCT = Math.max(0, 1 - F.aopCogsPct - F.aopOpexPct) * 100;
const drivers = CONFIG.scenarios.sliders.slice(0, 3).map(s => s.label);

const CHART_RESPONSES: { keywords: string[]; response: string; chart: ChartData; highlights?: { label: string; value: string; delta?: string }[] }[] = [
  {
    keywords: ["vs budget", "versus budget", "by business", "breakdown", "by bu", `by ${DIM_2_LABEL.toLowerCase()}`],
    response: `${REVENUE_LABEL} in the Q3 Forecast is ${fm(TOT_FC)} against a ${fm(TOT_BUD)} budget (${sgn(pct(TOT_FC, TOT_BUD))}%). ` +
      (worst ? `${worst.bu} explains the largest gap (${fm(worst.fc - worst.bud)}). ` : "") +
      (bestMargin ? `${bestMargin.bu} has the highest contribution margin at ${(bestMargin.cm * 100).toFixed(0)}%.` : ""),
    highlights: [
      { label: `${REVENUE_LABEL} (Q3F)`, value: fm(TOT_FC), delta: `${sgn(pct(TOT_FC, TOT_BUD))}% vs budget` },
      ...(worst ? [{ label: "Largest gap", value: worst.bu, delta: fm(worst.fc - worst.bud) }] : []),
      ...(bestMargin ? [{ label: "Best margin", value: bestMargin.bu, delta: `${(bestMargin.cm * 100).toFixed(0)}%` }] : []),
    ],
    chart: {
      chartType: "bar", label: `FY${FY} ${REVENUE_LABEL} — Q3 Forecast vs Budget (${CUR}${unit})`,
      data: BU_ROWS.map(r => ({ name: r.bu, value: scale(r.fc), budget: scale(r.bud) })),
      xKey: "name", yKey: "value",
    },
  },
  {
    keywords: ["entity", "by entity", "by country", "legal entit", `by ${DIM_1_LABEL.toLowerCase()}`],
    response: `By ${DIM_1_LABEL.toLowerCase()}, ${ENT_ROWS[0]?.e ?? "the largest entity"} carries ${fm(ENT_ROWS[0]?.rev ?? 0)} of the Q3 Forecast (${TOT_FC ? Math.round((ENT_ROWS[0]?.rev ?? 0) / TOT_FC * 100) : 0}% of the group).`,
    chart: {
      chartType: "horizontal-bar", label: `${REVENUE_LABEL} by ${DIM_1_LABEL} — Q3 Forecast (${CUR}${unit})`,
      data: ENT_ROWS.map(r => ({ name: r.e, value: scale(r.rev) })),
      xKey: "name", yKey: "value",
    },
  },
  {
    keywords: ["margin", "profitab", "contribution"],
    response: `Contribution margin ranges from ${(thinMargin?.cm * 100 || 0).toFixed(0)}% (${thinMargin?.bu}) to ${(bestMargin?.cm * 100 || 0).toFixed(0)}% (${bestMargin?.bu}). Group EBITDA margin in the budget is about ${EBITDA_PCT.toFixed(1)}%.`,
    chart: {
      chartType: "bar", label: `Contribution Margin % by ${DIM_2_LABEL}`,
      data: BU_ROWS.map(r => ({ name: r.bu, value: Math.round(r.cm * 1000) / 10 })),
      xKey: "name", yKey: "value",
    },
  },
];

const TEXT_PATTERNS: { keywords: string[]; response: string; generatesProposal?: boolean; proposalData?: any }[] = [
  {
    keywords: ["q3 forecast", "landing", "full year", "full-year"],
    response: `The Q3 Forecast lands FY${FY} ${REVENUE_LABEL.toLowerCase()} at **${fm(TOT_FC)}**, ${fm(TOT_FC - TOT_BUD)} (${sgn(pct(TOT_FC, TOT_BUD))}%) against the ${fm(TOT_BUD)} budget.` +
      (worst ? ` ${worst.bu} is the largest contributor to the gap.` : ""),
  },
  {
    keywords: ["risk", "downside", "concern", "worry"],
    response: `Top risks this morning:\n\n` + (drivers.length ? drivers.map((d, i) => `${i === 0 ? "🔴" : "🟡"} **${d}** — sensitivity modelled on the Scenarios page`).join("\n") : "🟡 Volume and price assumptions — see the Scenarios page") +
      (worst ? `\n🟡 **${worst.bu}** — ${fm(worst.fc - worst.bud)} vs budget in the Q3 Forecast` : ""),
  },
  {
    keywords: ["pending", "decision", "approve", "sign off", "approval"],
    response: `You have decisions pending in Workflow & Approvals: the Q3 Forecast revenue overlay, ${worst ? `the ${worst.bu} recovery plan, ` : ""}and the downside scenario review. Open the Workflow page to action them.`,
  },
  {
    keywords: ["accuracy", "mape", "forecast model"],
    response: `The volume forecast runs on SNOWFLAKE.ML.FORECAST across ${DIM_2_LABEL.toLowerCase()} series; backtest MAPE is shown on the ML Health card. Planners can override any proposal and every override is logged.`,
  },
  {
    keywords: ["proposal", "generate", "reallocat"],
    response: `Based on the Q3 Forecast I've generated a proposal to re-phase the ${worst?.bu ?? BUS[0]} plan towards its forecast run-rate.\n\n[Proposal Generated: ${worst?.bu ?? BUS[0]} re-phasing]`,
    generatesProposal: true,
    proposalData: { level: "leaf", metric: `${REVENUE_LABEL} (${CUR}${unit})`, current_value: scale(worst?.bud ?? 0), proposed_value: scale(worst?.fc ?? 0), confidence: 0.75, dimensions: { [DIM_2_LABEL]: worst?.bu ?? BUS[0], [DIM_1_LABEL]: ENTS[0] } },
  },
];

function findResponse(message: string, history?: ChatMessage[]): { response: string; chart?: ChartData; highlights?: { label: string; value: string; delta?: string }[]; generatesProposal: boolean; proposalData?: any } | null {
  const lower = message.toLowerCase();
  const recentContext = history && history.length > 0 ? history.slice(-4).map(m => m.content).join(" ").toLowerCase() : "";
  const combined = `${lower} ${recentContext}`;

  for (const pattern of CHART_RESPONSES) {
    if (pattern.keywords.some(k => lower.includes(k.toLowerCase()))) {
      return { response: pattern.response, chart: pattern.chart, highlights: pattern.highlights, generatesProposal: false };
    }
  }
  for (const pattern of TEXT_PATTERNS) {
    if (pattern.keywords.some(k => lower.includes(k.toLowerCase()))) {
      return { response: pattern.response, generatesProposal: pattern.generatesProposal || false, proposalData: pattern.proposalData };
    }
  }
  if (message.length < 80 && history && history.length > 0) {
    for (const pattern of TEXT_PATTERNS) {
      if (pattern.keywords.some(k => combined.includes(k.toLowerCase()))) {
        return { response: pattern.response, generatesProposal: pattern.generatesProposal || false, proposalData: pattern.proposalData };
      }
    }
  }
  return null;
}

// Live Talk-to-my-Data: Cortex Agent over the customer semantic view. Returns null on error/timeout.
async function liveAgent(message: string): Promise<string | null> {
  const body = JSON.stringify({ messages: [{ role: "user", content: [{ type: "text", text: message }] }], stream: false });
  const call = executeQuery<{ R: string }>(`SELECT SNOWFLAKE.CORTEX.DATA_AGENT_RUN('${AGENT_FQN}', ?) AS R`, [body])
    .then(rows => {
      const resp = JSON.parse(rows?.[0]?.R || "{}");
      const text = (resp.content || []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("\n").trim();
      return text || null;
    })
    .catch(() => null);
  const timeout = new Promise<null>(resolve => setTimeout(() => resolve(null), 40_000));
  return Promise.race([call, timeout]);
}

const FALLBACK = `I can answer from the ${CONFIG.company.short} planning data. Try asking about:\n\n• ${REVENUE_LABEL} by ${DIM_2_LABEL.toLowerCase()} vs budget\n• ${REVENUE_LABEL} by ${DIM_1_LABEL.toLowerCase()}\n• Contribution margin by ${DIM_2_LABEL.toLowerCase()}\n• The Q3 Forecast landing\n• Top risks and pending decisions`;

export async function POST(req: NextRequest) {
  try {
    const { message, history } = await req.json();
    const result = findResponse(String(message || ""), history);
    if (result) {
      return NextResponse.json({
        response: result.response,
        chart: result.chart || null,
        highlights: result.highlights || null,
        generatesProposal: result.generatesProposal,
        proposalData: result.proposalData || null,
      });
    }
    const live = await liveAgent(String(message || ""));
    return NextResponse.json({ response: live || FALLBACK, chart: null, highlights: null, generatesProposal: false, proposalData: null });
  } catch {
    return NextResponse.json({ response: "I encountered an error processing your request. Please try rephrasing your question.", chart: null, highlights: null, generatesProposal: false, proposalData: null });
  }
}

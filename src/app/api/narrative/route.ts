import { NextResponse } from "next/server";
import { CONFIG } from "@/lib/industry-config-data";

// ═══════════════════════════════════════════════════════════════
// PHASE NARRATIVES — opening / closing text per planning phase.
// Template defaults: every figure and name is derived from CONFIG so a fresh
// deployment is internally consistent. Phase 4C rewrites these with the
// customer storyline (figures from the seeded DB) and fills the SIGNAL tokens.
// ═══════════════════════════════════════════════════════════════
const F = CONFIG.financials;
const CUR = CONFIG.currency.code;
const FY = CONFIG.fiscalYear.currentYear;
const CO = CONFIG.company.short;
const QF = F.versionMultipliers["reforecast-q3"] ?? 1;
const BUS = CONFIG.dimensions.secondary.values;
const ENTS = CONFIG.dimensions.primary.values;
const BU_L = CONFIG.dimensions.secondary.label.toLowerCase();
const REV_L = (CONFIG.coa.is.find(a => a.id === "rev")?.label ?? "Revenue").replace(/^Total /, "");
const big = F.baseRevenue >= 5e9;
const fm = (v: number) => big ? `${CUR} ${(v / 1e9).toFixed(1)}B` : `${CUR} ${(v / 1e6).toFixed(1)}M`;
const sp = (v: number, d = 1) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(d)}`;

const fc = (bu: string) => (F.buRevenues[bu] || 0) * (QF + (F.buGrowthDeltas[bu]?.["reforecast-q3"] || 0));
const ROWS = BUS.map(bu => ({ bu, bud: F.buRevenues[bu] || 0, fc: fc(bu) }));
const TOT_B = ROWS.reduce((s, r) => s + r.bud, 0);
const TOT_F = ROWS.reduce((s, r) => s + r.fc, 0);
const VS = TOT_B ? (TOT_F / TOT_B - 1) * 100 : 0;
const lead = [...ROWS].sort((a, b) => b.fc - a.fc)[0];
const ahead = [...ROWS].sort((a, b) => (b.fc / (b.bud || 1)) - (a.fc / (a.bud || 1)))[0];
const behind = [...ROWS].sort((a, b) => (a.fc / (a.bud || 1)) - (b.fc / (b.bud || 1)))[0];
const delta = (r?: { fc: number; bud: number }) => (r ? r.fc - r.bud : 0);
const GM = F.aopGrossMarginPct * 100;
const EBIT = Math.max(0, 1 - F.aopCogsPct - F.aopOpexPct) * 100;
const COGS = TOT_F * CONFIG.cogs.totalPct;
const topCogs = [...CONFIG.cogs.categories].sort((a, b) => b.share - a.share)[0];
const HC = CONFIG.headcount.baseHc;
const PEOPLE = HC * CONFIG.headcount.avgCostPerFte;
const ENT1 = ENTS[0] ?? CO;
const LEAD_SHARE = TOT_F ? Math.round((lead?.fc ?? 0) / TOT_F * 100) : 0;

type Sig = { title: string; source: string; excerpt?: string };
type Phase = { opening: { narrative: string; signals: Sig[] }; closing: { narrative: string; signals: Sig[] } };
// Literal tokens (Phase 4B substitutes these strings verbatim)
const SIGNALS: Record<number, Sig> = {
  1: { title: "{{SIGNAL_1_TITLE}}", source: "{{SIGNAL_1_SOURCE}}", excerpt: "{{SIGNAL_1_EXCERPT}}" },
  2: { title: "{{SIGNAL_2_TITLE}}", source: "{{SIGNAL_2_SOURCE}}", excerpt: "{{SIGNAL_2_EXCERPT}}" },
  3: { title: "{{SIGNAL_3_TITLE}}", source: "{{SIGNAL_3_SOURCE}}", excerpt: "{{SIGNAL_3_EXCERPT}}" },
  4: { title: "{{SIGNAL_4_TITLE}}", source: "{{SIGNAL_4_SOURCE}}", excerpt: "{{SIGNAL_4_EXCERPT}}" },
  5: { title: "{{SIGNAL_5_TITLE}}", source: "{{SIGNAL_5_SOURCE}}", excerpt: "{{SIGNAL_5_EXCERPT}}" },
};
const SIG = (n: number): Sig => SIGNALS[n];

const NARRATIVES: Record<string, Phase> = {
  revenue: {
    opening: {
      narrative: `${CO} ${REV_L} in the Q3 Forecast is ${fm(TOT_F)}, ${sp(VS)}% against the ${fm(TOT_B)} budget.

${lead?.bu} is the largest ${BU_L} at ${fm(lead?.fc ?? 0)} (${LEAD_SHARE}% of group). ${ahead?.bu} is furthest ahead of plan (${fm(delta(ahead))}); ${behind?.bu} is furthest behind (${fm(delta(behind))}).

Key risk: the ${behind?.bu} gap widens if the volume drivers on the Scenarios page move against plan.`,
      signals: [SIG(1), SIG(2), SIG(3)],
    },
    closing: {
      narrative: `## Handover Summary — ${REV_L} Planning

${REV_L} targets validated across all ${BU_L}s and entities. Agent proposals reviewed and accepted or overridden by planners.

## Key Decisions
• ${behind?.bu} plan re-phased towards its forecast run-rate (${fm(delta(behind))})
• ${ahead?.bu} upside of ${fm(delta(ahead))} kept in the forecast, not yet in targets

## Recommendation for COGS Phase
Model ${topCogs?.label ?? "the largest cost line"} against the updated volume trajectory first — it is ${Math.round((topCogs?.share ?? 0) * 100)}% of COGS.`,
      signals: [SIG(4)],
    },
  },
  cogs: {
    opening: {
      narrative: `COGS planning models ${fm(COGS)} of cost of goods. Budget gross margin is ${GM.toFixed(1)}%.

${topCogs?.label ?? "The largest category"} is the largest cost line at ${Math.round((topCogs?.share ?? 0) * 100)}% of COGS${topCogs?.driver ? `, driven by ${topCogs.driver.toLowerCase()}` : ""}. Cost drivers are linked to the volume forecast so they flex with the ${REV_L.toLowerCase()} plan.`,
      signals: [SIG(4), SIG(3)],
    },
    closing: {
      narrative: `## Handover Summary — COGS Planning

Cost driver models validated across all COGS categories. Gross margin forecast confirmed at ${GM.toFixed(1)}% budget.

## Recommendation for Headcount Phase
Model direct headcount against the Q3 Forecast volume trajectory, starting with ${ahead?.bu}.`,
      signals: [SIG(4), SIG(5)],
    },
  },
  headcount: {
    opening: {
      narrative: `Headcount planning covers ${HC.toLocaleString()} FTEs. Total people cost of ${fm(PEOPLE)} is ${TOT_F ? (PEOPLE / TOT_F * 100).toFixed(1) : "0"}% of ${REV_L.toLowerCase()}.

Capacity pressure follows volume: ${ahead?.bu} is ahead of plan and needs the earliest staffing decision.`,
      signals: [SIG(1)],
    },
    closing: {
      narrative: `## Handover Summary — Headcount Planning

People cost models validated with wage inflation and attrition assumptions applied.

## Recommendation for Portfolio Consolidation
Stress-test the ${REV_L.toLowerCase()} uplift in ${ahead?.bu} against the hiring timeline.`,
      signals: [SIG(1)],
    },
  },
  portfolio_consolidation: {
    opening: {
      narrative: `The FY${FY} ${CO} P&L consolidates ${fm(TOT_F)} ${REV_L.toLowerCase()} in the Q3 Forecast (${sp(VS)}% vs budget), ${GM.toFixed(1)}% budget gross margin and about ${EBIT.toFixed(1)}% EBIT margin.

All upstream phases have validated their assumptions. The plan is ready for submission pending {{CFO_TITLE}} {{CFO_NAME}}'s sign-off.`,
      signals: [SIG(2), SIG(1)],
    },
    closing: {
      narrative: `## Board Submission Narrative — FY${FY} ${CO} P&L Plan

The FY${FY} plan of ${fm(TOT_F)} ${REV_L.toLowerCase()} has been validated through Revenue, COGS and Headcount phases with AI agent-assisted proposals.

## Risk Factors
• ${behind?.bu}: ${fm(delta(behind))} vs budget in the Q3 Forecast
• Driver sensitivities modelled on the Scenarios page

## AI/ML Governance
• Every agent proposal and planner override is logged in the audit trail
• Forecast models monitored on the ML Health card`,
      signals: [SIG(1), SIG(4)],
    },
  },
  "financial-statements": {
    opening: {
      narrative: `${CO} 3-Statement Model — Actuals reconciled to the GL. ${REV_L} ${fm(F.baseRevenue)} in the prior-year actuals; budget gross margin ${GM.toFixed(1)}% and EBIT margin about ${EBIT.toFixed(1)}%. The balance sheet balances and cash flow is derived from the P&L and balance sheet movements.`,
      signals: [
        { title: `${CO} GL Reconciliation`, source: "Finance Controller", excerpt: "GL accounts mapped to the planning COA. V_MAPPED_ACTUALS reconciles to the ERP extract within rounding." },
      ],
    },
    closing: {
      narrative: `## Financial Statements — Plan Submission Summary

3-Statement Model validated by {{CFO_NAME}}, {{CFO_TITLE}}. Actuals, Budget and Q3 Forecast reconciled.

## Key Metrics Locked
• ${REV_L}: ${fm(TOT_B)} budget / ${fm(TOT_F)} Q3 Forecast (${sp(VS)}%)
• Balance Sheet: Assets = Liabilities & Equity`,
      signals: [],
    },
  },
  "admin-coa": {
    opening: {
      narrative: `Chart of Accounts administration — ${CO} planning COA mapped to source GL accounts across IS, BS and CF. AI Auto-Map suggests mappings for unmapped accounts using Cortex.`,
      signals: [],
    },
    closing: {
      narrative: `## COA Admin — Session Summary\n\nHigh-confidence AI mappings confirmed; low-confidence mappings routed to the GL Controller for review.`,
      signals: [],
    },
  },
  "admin-dimensions": {
    opening: {
      narrative: `Dimension management — ${ENTS.length} ${CONFIG.dimensions.primary.label.toLowerCase()}s, ${BUS.length} ${BU_L}s, ${CONFIG.dimensions.tertiary.values.length} ${CONFIG.dimensions.tertiary.label.toLowerCase()} members and ${CONFIG.dimensions.quaternary.values.length} ${CONFIG.dimensions.quaternary.label.toLowerCase()} members. AI Suggest proposes missing hierarchy members.`,
      signals: [],
    },
    closing: {
      narrative: `## Dimensions Admin — Session Summary\n\nDimension members confirmed. Q3 Forecast version in draft pending close.`,
      signals: [],
    },
  },
  executive: {
    opening: {
      narrative: `Good morning, {{CFO_NAME}}. Here is your FY${FY} snapshot.

**${REV_L}** in the Q3 Forecast is ${fm(TOT_F)} — ${sp(VS)}% against budget. ${lead?.bu} is ${LEAD_SHARE}% of group ${REV_L.toLowerCase()}.

**Gross Margin** budget ${GM.toFixed(1)}%; **EBIT margin** about ${EBIT.toFixed(1)}%.

**Key movements:**
• ${behind?.bu}: ${fm(delta(behind))} vs budget
• ${ahead?.bu}: ${fm(delta(ahead))} vs budget

**Pending your decision:** items in Workflow & Approvals — Q3 overlay, ${behind?.bu} recovery plan and the downside scenario review.`,
      signals: [
        { title: "Weekly Forecast Delta Report", source: "FP&A Analytics", excerpt: `Largest single move: ${behind?.bu} ${fm(delta(behind))} vs budget.` },
      ],
    },
    closing: {
      narrative: `## Session Summary — Executive Review

Morning cockpit review completed. Pending decisions flagged for action.

## Next Steps
• Review the ${behind?.bu} proposal from {{AGENT_1_NAME}}
• Sign off the Q3 overlay in Workflow & Approvals
• Review the downside scenario in Scenario Analysis`,
      signals: [],
    },
  },
};

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const phase = (searchParams.get("phase") || "revenue").replace(/^\//, "");
  const type = (searchParams.get("type") || "opening") as "opening" | "closing";

  const phaseData = NARRATIVES[phase];
  if (!phaseData) {
    return NextResponse.json({ narrative: "No narrative available for this phase.", signals: [] });
  }

  return NextResponse.json(phaseData[type]);
}

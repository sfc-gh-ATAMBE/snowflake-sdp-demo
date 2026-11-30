// ═══════════════════════════════════════════════════════════════
// PAGE CONTENT — Industry-specific data for page components
// No "use client" directive — safe to import from anywhere.
//
// All text uses double-brace token placeholders replaced by Phase 4B (see manifest.json).
// Numeric values are defaults rewritten by Phase 4C.
// Pages import from here instead of hardcoding business data.
// ═══════════════════════════════════════════════════════════════

import type { AgentProposal } from "@/components/agent-panel";
import type { DetectedAnomaly } from "@/components/time-planning-grid";
import { CONFIG } from "@/lib/industry-config-data";

// ─── Revenue page: Agent proposals ──────────────────────────
// Cluster proposals apply proposed/current as a ratio to the matching format row.
export const REVENUE_PROPOSALS: AgentProposal[] = [
  // 4 cluster-level proposals
  { id: "r1", level: "cluster", dimensions: { "BU": "{{BU_1_NAME}}", "Region": "{{REGION_1}}" }, metric: "Net Revenue ({{CURRENCY_CODE}} M)", current_value: 1280, proposed_value: 1357, confidence: 0.88, rationale: "{{PROPOSAL_R1_RATIONALE}}", suggestion_type: { method: "PROBABILISTIC", model: "Cortex ML" }, status: "pending" },
  { id: "r2", level: "cluster", dimensions: { "BU": "{{BU_2_NAME}}", "Region": "{{REGION_2}}" }, metric: "Net Revenue ({{CURRENCY_CODE}} M)", current_value: 1120, proposed_value: 1187, confidence: 0.91, rationale: "{{PROPOSAL_R2_RATIONALE}}", suggestion_type: { method: "PROBABILISTIC", model: "Cortex ML" }, status: "pending" },
  { id: "r3", level: "cluster", dimensions: { "BU": "{{BU_3_NAME}}", "Region": "{{REGION_3}}" }, metric: "Net Revenue ({{CURRENCY_CODE}} M)", current_value: 460, proposed_value: 488, confidence: 0.82, rationale: "{{PROPOSAL_R3_RATIONALE}}", suggestion_type: { method: "HEURISTIC" }, status: "pending" },
  { id: "r4", level: "cluster", dimensions: { "BU": "{{BU_2_NAME}}", "Region": "{{REGION_1}}" }, metric: "Net Revenue ({{CURRENCY_CODE}} M)", current_value: 1520, proposed_value: 1581, confidence: 0.85, rationale: "{{PROPOSAL_R4_RATIONALE}}", suggestion_type: { method: "DETERMINISTIC" }, status: "pending" },
  // 11 cell-level proposals
  { id: "c1", level: "leaf", dimensions: { "BU": "{{BU_2_NAME}}", "Product": "{{PRODUCT_2}}", "Entity": "{{ENTITY_2}}" }, metric: "Volume ({{PXQ_VOLUME_LABEL}})", current_value: 18500, proposed_value: 19610, confidence: 0.89, rationale: "{{PROPOSAL_C1_RATIONALE}}", suggestion_type: { method: "PROBABILISTIC", model: "Cortex ML" }, status: "pending" },
  { id: "c2", level: "leaf", dimensions: { "BU": "{{BU_1_NAME}}", "Product": "{{PRODUCT_5}}", "Entity": "{{ENTITY_1}}" }, metric: "{{PXQ_PRICE_LABEL}}", current_value: 1720, proposed_value: 1789, confidence: 0.78, rationale: "{{PROPOSAL_C2_RATIONALE}}", suggestion_type: { method: "PROBABILISTIC", model: "Cortex ML" }, status: "pending" },
  { id: "c3", level: "leaf", dimensions: { "BU": "{{BU_3_NAME}}", "Product": "{{PRODUCT_1}}", "Channel": "{{CHANNEL_1}}" }, metric: "{{PXQ_PRICE_LABEL}}", current_value: 1465, proposed_value: 1524, confidence: 0.85, rationale: "{{PROPOSAL_C3_RATIONALE}}", suggestion_type: { method: "DETERMINISTIC" }, status: "pending" },
  { id: "c4", level: "leaf", dimensions: { "BU": "{{BU_3_NAME}}", "Product": "{{PRODUCT_6}}", "Entity": "{{ENTITY_1}}" }, metric: "Volume ({{PXQ_VOLUME_LABEL}})", current_value: 12200, proposed_value: 12932, confidence: 0.81, rationale: "{{PROPOSAL_C4_RATIONALE}}", suggestion_type: { method: "HEURISTIC" }, status: "pending" },
  { id: "c5", level: "leaf", dimensions: { "BU": "{{BU_2_NAME}}", "Product": "{{PRODUCT_3}}", "Entity": "{{ENTITY_3}}" }, metric: "Volume ({{PXQ_VOLUME_LABEL}})", current_value: 8900, proposed_value: 9345, confidence: 0.77, rationale: "{{PROPOSAL_C5_RATIONALE}}", suggestion_type: { method: "PROBABILISTIC", model: "Cortex ML" }, status: "pending" },
  { id: "c6", level: "leaf", dimensions: { "BU": "{{BU_1_NAME}}", "Product": "{{PRODUCT_4}}", "Entity": "{{ENTITY_2}}" }, metric: "{{PXQ_PRICE_LABEL}}", current_value: 1290, proposed_value: 1342, confidence: 0.74, rationale: "{{PROPOSAL_C6_RATIONALE}}", suggestion_type: { method: "DETERMINISTIC" }, status: "pending" },
  { id: "c7", level: "leaf", dimensions: { "BU": "{{BU_3_NAME}}", "Product": "{{PRODUCT_1}}", "Entity": "{{ENTITY_3}}" }, metric: "Volume ({{PXQ_VOLUME_LABEL}})", current_value: 6800, proposed_value: 7140, confidence: 0.80, rationale: "{{PROPOSAL_C7_RATIONALE}}", suggestion_type: { method: "PROBABILISTIC", model: "Cortex ML" }, status: "pending" },
  { id: "c8", level: "leaf", dimensions: { "BU": "{{BU_2_NAME}}", "Product": "{{PRODUCT_2}}", "Entity": "{{ENTITY_1}}" }, metric: "{{PXQ_PRICE_LABEL}}", current_value: 4615, proposed_value: 4800, confidence: 0.86, rationale: "{{PROPOSAL_C8_RATIONALE}}", suggestion_type: { method: "PROBABILISTIC", model: "Cortex ML" }, status: "pending" },
  { id: "c9", level: "leaf", dimensions: { "BU": "{{BU_1_NAME}}", "Product": "{{PRODUCT_5}}", "Entity": "{{ENTITY_3}}" }, metric: "Volume ({{PXQ_VOLUME_LABEL}})", current_value: 5200, proposed_value: 5460, confidence: 0.76, rationale: "{{PROPOSAL_C9_RATIONALE}}", suggestion_type: { method: "HEURISTIC" }, status: "pending" },
  { id: "c10", level: "leaf", dimensions: { "BU": "{{BU_3_NAME}}", "Product": "{{PRODUCT_6}}", "Channel": "{{CHANNEL_5}}" }, metric: "{{PXQ_PRICE_LABEL}}", current_value: 1185, proposed_value: 1220, confidence: 0.73, rationale: "{{PROPOSAL_C10_RATIONALE}}", suggestion_type: { method: "DETERMINISTIC" }, status: "pending" },
  { id: "c11", level: "leaf", dimensions: { "BU": "{{BU_2_NAME}}", "Product": "{{PRODUCT_3}}", "Channel": "{{CHANNEL_1}}" }, metric: "Volume ({{PXQ_VOLUME_LABEL}})", current_value: 4100, proposed_value: 4305, confidence: 0.79, rationale: "{{PROPOSAL_C11_RATIONALE}}", suggestion_type: { method: "PROBABILISTIC", model: "Cortex ML" }, status: "pending" },
];

// ─── Revenue page: Anomaly templates ────────────────────────
// rowId must match "rev-{BU_NAME}" pattern from the revenue grid.
// suggestedValue is relative to the format's monthly plan baseline (PxQ × seasonality).
function monthlyBase(bu: string, periodKey: string): number {
  const pxq = CONFIG.pxqData[bu];
  if (!pxq || !periodKey) return 0;
  const monthIdx = parseInt(periodKey.slice(5)) - 1;
  return pxq.monthlyVolume * pxq.unitPrice * (pxq.seasonality[monthIdx] || 1.0);
}

export function getRevenueAnomalies(periods: { key: string; isActual: boolean }[]): DetectedAnomaly[] {
  const fp = periods.filter(p => !p.isActual);
  const k1 = fp[1]?.key || "", k2 = fp[1]?.key || "", k3 = fp[2]?.key || "";
  return [
    { id: "anom-rev-1", rowId: `rev-{{BU_1_NAME}}`, periodKey: fp[1]?.key || "", severity: "HIGH", description: "{{ANOMALY_REV_1}}", suggestedValue: 345000000 },
    { id: "anom-rev-2", rowId: `rev-{{BU_2_NAME}}`, periodKey: fp[1]?.key || "", severity: "MEDIUM", description: "{{ANOMALY_REV_2}}", suggestedValue: 275000000 },
    { id: "anom-rev-3", rowId: `rev-{{BU_3_NAME}}`, periodKey: fp[2]?.key || "", severity: "MEDIUM", description: "{{ANOMALY_REV_3}}", suggestedValue: 210000000 },
  ];
}

// ─── Revenue page: AI signal text per BU ────────────────────
export const REVENUE_AI_SIGNAL_TEXT: Record<string, string> = {
  "{{BU_1_NAME}}": "{{BU_1_AI_REVENUE_SIGNAL}}",
  "{{BU_2_NAME}}": "{{BU_2_AI_REVENUE_SIGNAL}}",
  "{{BU_3_NAME}}": "{{BU_3_AI_REVENUE_SIGNAL}}",
};

// ─── Revenue page: Agent panel display name ─────────────────
export const REVENUE_AGENT_NAME = "Trading & Sales Copilot";

// ─── Report: Product line account names ─────────────────────
// Used by report-mock.ts for the IS product-line breakdown
export const REPORT_PRODUCT_LINES = [
  { code: "1110", name: "{{BU_1_NAME}}" },
  { code: "1120", name: "{{BU_2_NAME}}" },
  { code: "1130", name: "{{BU_3_NAME}}" },
  { code: "1140", name: "{{BU_4_NAME}}" },
  { code: "1150", name: "{{BU_5_NAME}}" },
  { code: "1160", name: "{{BU_6_NAME}}" },
];

// ─── Site names (used across COGS, CapEx, HC, OpEx pages) ───
export const SITE_1 = "{{SITE_1}}";
export const SITE_2 = "{{SITE_2}}";
export const SITE_3 = "{{SITE_3}}";

// ─── Consolidation: IC trade flow descriptions ──────────────
export const IC_TRADE_DESCRIPTIONS: Record<string, string> = Object.fromEntries(
  (CONFIG.intercompany?.flows || []).map(f => [`${f.fromEntity}→${f.toEntity}`, f.description])
);

// ─── Audit page: sample dimension values ────────────────────
export const AUDIT_SAMPLE_BU_2 = "{{AUDIT_SAMPLE_BU_2}}";
export const AUDIT_SAMPLE_REASONS = [
  "{{AUDIT_REASON_1}}",
  "{{AUDIT_REASON_2}}",
  "{{AUDIT_REASON_3}}",
  "{{AUDIT_REASON_4}}",
  "{{AUDIT_REASON_5}}",
  "{{AUDIT_REASON_6}}",
];

// ─── Talk to my data (Analyst page + /api/analyst) ──────────────
// Grounded Q&A shared by the analyst page (static Pages build) and /api/analyst.
// Template defaults are derived from CONFIG; Phase 4C replaces ANALYST_SUGGESTIONS /
// ANALYST_ANSWERS with the customer TTMD questions (figures from the seeded DB / RPT_* tables).
export interface AnalystAnswer {
  narrative: string;
  highlights?: { label: string; value: string; delta?: string; direction?: "up" | "down" | "neutral" }[];
  table?: { headers: string[]; rows: string[][] } | null;
  chartType?: "bar" | "line" | null;
  chartData?: { label: string; value: number }[] | null;
  sql?: string;
  followUps?: string[];
}

const _AF = CONFIG.financials;
const _ACUR = CONFIG.currency.code;
const _AQF = _AF.versionMultipliers["reforecast-q3"] ?? 1;
const _ABUS = CONFIG.dimensions.secondary.values;
const _AENTS = CONFIG.dimensions.primary.values;
const _ABU_L = CONFIG.dimensions.secondary.label;
const _AENT_L = CONFIG.dimensions.primary.label;
const _AREV_L = (CONFIG.coa.is.find(a => a.id === "rev")?.label ?? "Revenue").replace(/^Total /, "");
const _Abig = _AF.baseRevenue >= 5e9;
const _Afm = (v: number) => _Abig ? `${_ACUR} ${(v / 1e9).toFixed(2)}B` : `${_ACUR} ${(v / 1e6).toFixed(1)}M`;
const _Asc = (v: number) => Math.round(v / (_Abig ? 1e7 : 1e4)) / 100;
const _AbuFc = (bu: string) => (_AF.buRevenues[bu] || 0) * (_AQF + (_AF.buGrowthDeltas[bu]?.["reforecast-q3"] || 0));
const _AROWS = _ABUS.map(bu => ({ bu, bud: _AF.buRevenues[bu] || 0, fc: _AbuFc(bu), cm: 1 - (_AF.buCogsPct[bu] ?? _AF.aopCogsPct) }));
const _ATOT_B = _AROWS.reduce((s, r) => s + r.bud, 0);
const _ATOT_F = _AROWS.reduce((s, r) => s + r.fc, 0);
const _Apct = (a: number, b: number) => `${a >= b ? "+" : "−"}${Math.abs(b ? (a / b - 1) * 100 : 0).toFixed(1)}%`;
const _AENT_ROWS = _AENTS.map(e => ({ e, rev: _ABUS.reduce((s, bu) => s + _AbuFc(bu) * (_AF.buEntityShares[bu]?.[e] || 0), 0) }));
const _AFY = CONFIG.fiscalYear.currentYear;

export const ANALYST_SUGGESTIONS = [
  `Where does the FY${_AFY} Q3 Forecast land versus budget by ${_ABU_L.toLowerCase()}?`,
  `What is ${_AREV_L.toLowerCase()} by ${_AENT_L.toLowerCase()} in the Q3 Forecast?`,
  `Which ${_ABU_L.toLowerCase()} has the highest contribution margin?`,
  "What are the top risks to the full-year landing?",
];

export const ANALYST_ANSWERS: { match: RegExp; answer: AnalystAnswer }[] = [
  {
    match: /(q3 forecast|landing|land).*(budget)|vs budget|versus budget/i,
    answer: {
      narrative: `The Q3 Forecast lands FY${_AFY} ${_AREV_L.toLowerCase()} at ${_Afm(_ATOT_F)} against a ${_Afm(_ATOT_B)} budget (${_Apct(_ATOT_F, _ATOT_B)}).`,
      highlights: [
        { label: `${_AREV_L} (Q3F)`, value: _Afm(_ATOT_F), delta: `${_Apct(_ATOT_F, _ATOT_B)} vs budget`, direction: _ATOT_F >= _ATOT_B ? "up" : "down" },
        { label: "Budget", value: _Afm(_ATOT_B) },
      ],
      table: { headers: [_ABU_L, "Q3 Forecast", "Budget", "Var %"], rows: _AROWS.map(r => [r.bu, _Afm(r.fc), _Afm(r.bud), _Apct(r.fc, r.bud)]) },
      chartType: "bar",
      chartData: _AROWS.map(r => ({ label: r.bu, value: _Asc(r.fc) })),
      sql: `SELECT ${_ABU_L.toUpperCase().replace(/[^A-Z0-9]+/g, "_")}, SUM(FORECAST) AS Q3_FORECAST, SUM(BUDGET) AS BUDGET\nFROM {{DB_NAME}}.PUBLIC.V_PLAN_COMPOSED\nWHERE FISCAL_YEAR = ${_AFY} AND ACCOUNT_ID = 'rev'\nGROUP BY 1 ORDER BY 2 DESC;`,
      followUps: analystFollowUps(0),
    },
  },
  {
    match: /(by entity|by country|legal entit)|entity/i,
    answer: {
      narrative: `${_AENT_ROWS.slice().sort((a, b) => b.rev - a.rev)[0]?.e ?? "The largest entity"} carries the largest share of the Q3 Forecast.`,
      table: { headers: [_AENT_L, "Q3 Forecast", "Share %"], rows: _AENT_ROWS.map(r => [r.e, _Afm(r.rev), `${(_ATOT_F ? r.rev / _ATOT_F * 100 : 0).toFixed(1)}%`]) },
      chartType: "bar",
      chartData: _AENT_ROWS.map(r => ({ label: r.e, value: _Asc(r.rev) })),
      followUps: analystFollowUps(1),
    },
  },
  {
    match: /margin|profitab/i,
    answer: {
      narrative: `Contribution margin by ${_ABU_L.toLowerCase()} in the budget ranges from ${(Math.min(..._AROWS.map(r => r.cm)) * 100).toFixed(0)}% to ${(Math.max(..._AROWS.map(r => r.cm)) * 100).toFixed(0)}%.`,
      chartType: "bar",
      chartData: _AROWS.map(r => ({ label: r.bu, value: Math.round(r.cm * 1000) / 10 })),
      followUps: analystFollowUps(2),
    },
  },
];

function analystFollowUps(skip: number): string[] {
  return ANALYST_SUGGESTIONS.filter((_, i) => i !== skip).slice(0, 3);
}

export const ANALYST_FALLBACK: AnalystAnswer = {
  narrative: `I can answer questions on the ${CONFIG.company.short} P&L, budget vs actual and the Q3 Forecast from the finance semantic view. Try one of the suggested questions.`,
  followUps: ANALYST_SUGGESTIONS.slice(0, 3),
};

export function matchAnalystAnswer(question: string): AnalystAnswer | null {
  for (const qa of ANALYST_ANSWERS) if (qa.match.test(question)) return qa.answer;
  return null;
}

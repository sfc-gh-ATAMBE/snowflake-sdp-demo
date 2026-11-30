"use client";
import { fmtMoney } from "@/lib/utils";
import { useMemo, useState, useCallback } from "react";
import { useApp, PHASE_WRITE_ROLE } from "@/lib/context";
import { usePlanning, useEffectiveEntityFilter, BUSINESS_UNITS, BU_ENTITY_SHARES, PRODUCT_SHARES, CHANNEL_SPLITS } from "@/lib/planning-context";
import { DimensionSelectors } from "@/components/dimension-selectors";
import { ChartCard, SeriesConfig, ChartType } from "@/components/chart-picker";
import { MultiChart } from "@/components/multi-chart";
import { KpiCard } from "@/components/kpi-card";
import { TimePlanningGrid } from "@/components/time-planning-grid";
import type { TimeRow, Period, ForecastMethod, DetectedAnomaly } from "@/components/time-planning-grid";
import { AgentPanel } from "@/components/agent-panel";
import type { AgentProposal } from "@/components/agent-panel";
import { GenerateNarrative } from "@/components/generate-narrative";
import { SegmentedToggle } from "@/components/segmented-toggle";
import { PageHeader } from "@/components/page-header";
import { logEdit } from "@/lib/log-edit";
import DrillDownPanel from "@/components/DrillDownPanel";
import { PageDashboard } from "@/components/page-dashboard";

// ═══════════════════════════════════════════════════════════════
// Revenue Planning — Industry Module Page
// SDP v2.0 Industry Page Template
// ═══════════════════════════════════════════════════════════════

// ─── PERIOD GENERATION ────────────────────────────────────────
function generatePeriods(): Period[] {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const periods: Period[] = [];
  for (let offset = 0; offset < 19; offset++) {
    const date = new Date(currentYear, currentMonth - 7 + offset, 1);
    const y = date.getFullYear();
    const m = date.getMonth();
    periods.push({
      key: `${y}-${String(m + 1).padStart(2, "0")}`,
      label: `${monthNames[m]} ${String(y).slice(2)}`,
      isActual: date < new Date(currentYear, currentMonth, 1),
      fiscalYear: `FY${String(y).slice(2)}`,
    });
  }
  return periods;
}

// ─── MODULE DATA CONFIGURATION ────────────────────────────────
// Phase 4C-2 substitutes these from industry-templates/{tier}/{industry}/modules/{module}.md

const MODULE_SLUG = "/revenue";
const MODULE_TITLE = "Revenue Planning";
const MODULE_SUBTITLE = "Revenue Planning & Analysis";
const MODULE_AGENT_NAME = "Planning Copilot";
const MODULE_PHASE_NAME = "Q3 Reforecast";

// Row definitions: each row generates a time series across all periods
const MODULE_ROWS: Array<{ id: string; label: string; baseValue: number; seasonality: number[]; aiRationale: string }> = [
  { id: "{{MODULE_ROW_1_ID}}", label: "{{MODULE_ROW_1_LABEL}}", baseValue: {{MODULE_ROW_1_BASE}}, seasonality: [{{MODULE_ROW_1_SEASON}}], aiRationale: "{{MODULE_ROW_1_AI_RATIONALE}}" },
  { id: "{{MODULE_ROW_2_ID}}", label: "{{MODULE_ROW_2_LABEL}}", baseValue: {{MODULE_ROW_2_BASE}}, seasonality: [{{MODULE_ROW_2_SEASON}}], aiRationale: "{{MODULE_ROW_2_AI_RATIONALE}}" },
  { id: "{{MODULE_ROW_3_ID}}", label: "{{MODULE_ROW_3_LABEL}}", baseValue: {{MODULE_ROW_3_BASE}}, seasonality: [{{MODULE_ROW_3_SEASON}}], aiRationale: "{{MODULE_ROW_3_AI_RATIONALE}}" },
  { id: "{{MODULE_ROW_4_ID}}", label: "{{MODULE_ROW_4_LABEL}}", baseValue: {{MODULE_ROW_4_BASE}}, seasonality: [{{MODULE_ROW_4_SEASON}}], aiRationale: "{{MODULE_ROW_4_AI_RATIONALE}}" },
  { id: "{{MODULE_ROW_5_ID}}", label: "{{MODULE_ROW_5_LABEL}}", baseValue: {{MODULE_ROW_5_BASE}}, seasonality: [{{MODULE_ROW_5_SEASON}}], aiRationale: "{{MODULE_ROW_5_AI_RATIONALE}}" },
  { id: "{{MODULE_ROW_6_ID}}", label: "{{MODULE_ROW_6_LABEL}}", baseValue: {{MODULE_ROW_6_BASE}}, seasonality: [{{MODULE_ROW_6_SEASON}}], aiRationale: "{{MODULE_ROW_6_AI_RATIONALE}}" },
];

const MODULE_KPIS: Array<{ label: string; format: "currency" | "pct" | "number" | "pence"; sparkData: number[] }> = [
  { label: "{{MODULE_KPI_1_LABEL}}", format: "{{MODULE_KPI_1_FMT}}" as any, sparkData: [{{MODULE_KPI_1_SPARK}}] },
  { label: "{{MODULE_KPI_2_LABEL}}", format: "{{MODULE_KPI_2_FMT}}" as any, sparkData: [{{MODULE_KPI_2_SPARK}}] },
  { label: "{{MODULE_KPI_3_LABEL}}", format: "{{MODULE_KPI_3_FMT}}" as any, sparkData: [{{MODULE_KPI_3_SPARK}}] },
  { label: "{{MODULE_KPI_4_LABEL}}", format: "{{MODULE_KPI_4_FMT}}" as any, sparkData: [{{MODULE_KPI_4_SPARK}}] },
];

const MODULE_CHART_SERIES: string[] = ["{{MODULE_CHART_SERIES_1}}", "{{MODULE_CHART_SERIES_2}}", "{{MODULE_CHART_SERIES_3}}"];
const MODULE_CHART_DEFAULT: ChartType = "waterfall" as ChartType;

const MODULE_INSIGHT = `Revenue trending above AOP target`;
const MODULE_RECOMMENDATION = `Review {{BU_1_NAME}} profitability for expansion`;

// ─── AI PROPOSALS ─────────────────────────────────────────────
const MODULE_PROPOSALS: AgentProposal[] = [
  { id: "/revenue-p1", level: "cluster", dimensions: { "{{MODULE_PROP_1_DIM_KEY}}": "{{MODULE_PROP_1_DIM_VAL}}" }, metric: "{{MODULE_PROP_1_METRIC}}", current_value: {{MODULE_PROP_1_CURRENT}}, proposed_value: {{MODULE_PROP_1_PROPOSED}}, confidence: {{MODULE_PROP_1_CONFIDENCE}}, rationale: "{{MODULE_PROP_1_RATIONALE}}", status: "pending" },
  { id: "/revenue-p2", level: "cluster", dimensions: { "{{MODULE_PROP_2_DIM_KEY}}": "{{MODULE_PROP_2_DIM_VAL}}" }, metric: "{{MODULE_PROP_2_METRIC}}", current_value: {{MODULE_PROP_2_CURRENT}}, proposed_value: {{MODULE_PROP_2_PROPOSED}}, confidence: {{MODULE_PROP_2_CONFIDENCE}}, rationale: "{{MODULE_PROP_2_RATIONALE}}", status: "pending" },
  { id: "/revenue-p3", level: "leaf", dimensions: { "{{MODULE_PROP_3_DIM_KEY}}": "{{MODULE_PROP_3_DIM_VAL}}" }, metric: "{{MODULE_PROP_3_METRIC}}", current_value: {{MODULE_PROP_3_CURRENT}}, proposed_value: {{MODULE_PROP_3_PROPOSED}}, confidence: {{MODULE_PROP_3_CONFIDENCE}}, rationale: "{{MODULE_PROP_3_RATIONALE}}", status: "pending" },
];

// Tab definitions
const TABS = [
  { value: "summary" as const, label: "{{MODULE_TAB_1_LABEL}}" },
  { value: "detail" as const, label: "{{MODULE_TAB_2_LABEL}}" },
  { value: "trend" as const, label: "{{MODULE_TAB_3_LABEL}}" },
];
type TabValue = typeof TABS[number]["value"];

// ─── DATA GENERATION ──────────────────────────────────────────

function generateRows(periods: Period[]): TimeRow[] {
  const rows: TimeRow[] = [];
  const totalValues: Record<string, number> = {};
  periods.forEach(p => { totalValues[p.key] = 0; });

  const forecastPeriods = periods.filter(p => !p.isActual);

  for (const rowDef of MODULE_ROWS) {
    const values: Record<string, number> = {};
    const aiSuggestions: Record<string, number> = {};
    const aiSuggestionMeta: Record<string, { confidence: number; signal: string }> = {};

    for (const p of periods) {
      const monthIdx = parseInt(p.key.slice(5)) - 1;
      const season = rowDef.seasonality[monthIdx] || 1.0;
      const value = Math.round(rowDef.baseValue * season);
      values[p.key] = value;
      totalValues[p.key] += value;
    }

    // AI suggestions on 3-4 forecast cells
    for (let i = 1; i < Math.min(5, forecastPeriods.length); i += 2) {
      const fp = forecastPeriods[i];
      const base = values[fp.key];
      if (base > 0) {
        const uplift = 1 + (0.02 + i * 0.008);
        aiSuggestions[fp.key] = Math.round(base * uplift);
        aiSuggestionMeta[fp.key] = {
          confidence: 0.78 + i * 0.03,
          signal: rowDef.aiRationale,
        };
      }
    }

    rows.push({
      id: rowDef.id,
      label: rowDef.label,
      level: 1,
      isGroup: false,
      values,
      aiSuggestions: Object.keys(aiSuggestions).length > 0 ? aiSuggestions : undefined,
      aiRationale: rowDef.aiRationale,
    });
  }

  rows.unshift({
    id: `${MODULE_SLUG.replace(/^\//, "")}-total`,
    label: `Total — ${MODULE_TITLE}`,
    level: 0,
    isGroup: true,
    values: totalValues,
    children: MODULE_ROWS.map(r => r.id),
  });

  return rows;
}

// ─── COMPONENT ────────────────────────────────────────────────

export default function IndustryModulePage() {
  const { currentRole } = useApp();
  const { selectedEntity, selectedBusinessUnit, selectedVersion } = usePlanning();
  const effectiveEntities = useEffectiveEntityFilter();

  const periods = useMemo(() => generatePeriods(), []);
  const [rows, setRows] = useState(() => generateRows(periods));
  const [proposals, setProposals] = useState(MODULE_PROPOSALS);
  const [activeTab, setActiveTab] = useState<TabValue>("summary");
  const [drillState, setDrillState] = useState<{ rowLabel: string; accountCode: string; periodKey: string; periodLabel: string; value: number; isActual: boolean } | null>(null);

  // Compute KPIs from row data
  const kpiValues = useMemo(() => {
    const totals = rows.filter(r => !r.isGroup);
    const actualPeriods = periods.filter(p => p.isActual);
    const lastActual = actualPeriods[actualPeriods.length - 1];

    const firstActual = actualPeriods[0];
    // KPI i reads leaf row i (falls back to the total row): last actual value, delta vs first actual.
    // Currency/number rows are monthly flows and are annualised; pct/pence rows are shown as-is.
    return MODULE_KPIS.map((kpi, idx) => {
      const row = totals[idx] ?? rows.find(r => r.isGroup);
      const last = lastActual && row ? row.values[lastActual.key] || 0 : 0;
      const first = firstActual && row ? row.values[firstActual.key] || 0 : 0;
      const delta = first ? Number((((last - first) / Math.abs(first)) * 100).toFixed(1)) : 0;
      let value = "";

      if (kpi.format === "currency") {
        value = fmtMoney(last * 12);
      } else if (kpi.format === "pct") {
        value = `${last.toFixed(1)}%`;
      } else if (kpi.format === "pence") {
        value = `${last.toFixed(1)}p`;
      } else {
        value = Math.round(last * 12).toLocaleString();
      }

      return { label: kpi.label, value, delta, sparkData: kpi.sparkData, status: (delta >= 0 ? "positive" : "negative") as "positive" | "negative" };
    });
  }, [rows, periods]);

  // Chart data from rows
  const chartData = useMemo(() => {
    return periods.map(p => {
      const entry: Record<string, any> = { name: p.label };
      for (const row of rows.filter(r => !r.isGroup)) {
        entry[row.label] = row.values[p.key] || 0;
      }
      return entry;
    });
  }, [rows, periods]);

  // Anomalies computed from data
  const anomalies: DetectedAnomaly[] = useMemo(() => {
    const fp = periods.filter(p => !p.isActual);
    if (fp.length < 4 || rows.length < 3) return [];
    const row1 = rows.find(r => r.id === MODULE_ROWS[0]?.id);
    const row2 = rows.find(r => r.id === MODULE_ROWS[1]?.id);
    return [
      {
        id: `${MODULE_SLUG}-anom-1`,
        rowId: MODULE_ROWS[0]?.id || "",
        periodKey: fp[2]?.key || "",
        severity: "HIGH",
        description: `{{MODULE_ANOMALY_1_DESC}}`,
        suggestedValue: Math.round((row1?.values[fp[2]?.key] || 1000) * {{MODULE_ANOMALY_1_MULT}}),
      },
      {
        id: `${MODULE_SLUG}-anom-2`,
        rowId: MODULE_ROWS[1]?.id || "",
        periodKey: fp[4]?.key || "",
        severity: "MEDIUM",
        description: `{{MODULE_ANOMALY_2_DESC}}`,
        suggestedValue: Math.round((row2?.values[fp[4]?.key] || 1000) * {{MODULE_ANOMALY_2_MULT}}),
      },
    ];
  }, [periods, rows]);

  // Cell edit handler
  const handleCellChange = useCallback((rowId: string, periodKey: string, value: number) => {
    setRows(prev => prev.map(row => {
      if (row.id === rowId) {
        const prevVal = row.values[periodKey] || 0;
        logEdit({ module: MODULE_SLUG, accountCode: rowId, period: periodKey, versionId: 2, previousValue: prevVal, newValue: value, source: "MANUAL" });
        return { ...row, values: { ...row.values, [periodKey]: value } };
      }
      if (row.isGroup) {
        const children = prev.filter(r => !r.isGroup);
        const newTotal = children.reduce((s, c) => s + (c.id === rowId ? value : (c.values[periodKey] || 0)), 0);
        return { ...row, values: { ...row.values, [periodKey]: newTotal } };
      }
      return row;
    }));
  }, []);

  // Proposal handlers
  const handleAcceptProposal = useCallback((id: string) => {
    const proposal = proposals.find(p => p.id === id);
    if (!proposal) return;
    setProposals(prev => prev.map(p => p.id === id ? { ...p, status: "accepted" as const } : p));
    const ratio = proposal.proposed_value / proposal.current_value;
    const targetDim = Object.values(proposal.dimensions)[0];
    setRows(prev => prev.map(row => {
      if (row.label === targetDim || row.id.includes(targetDim.toLowerCase().replace(/[^a-z0-9]/g, "-"))) {
        const updated = { ...row.values };
        const forecasts = periods.filter(p => !p.isActual);
        for (const fp of forecasts) {
          updated[fp.key] = Math.round((updated[fp.key] || 0) * ratio);
        }
        return { ...row, values: updated };
      }
      return row;
    }));
  }, [proposals, periods]);

  const handleRejectProposal = useCallback((id: string, reason: string) => {
    setProposals(prev => prev.map(p => p.id === id ? { ...p, status: "rejected" as const } : p));
  }, []);

  const pendingCount = proposals.filter(p => p.status === "pending").length;

  // Drill-down handler
  const handleDrillDown = useCallback((rowId: string, rowLabel: string, periodKey: string, periodLabel: string, value: number) => {
    setDrillState({ rowLabel, accountCode: rowId, periodKey, periodLabel, value, isActual: periods.find(p => p.key === periodKey)?.isActual || false });
  }, [periods]);

  // {{CURRENCY_CODE}} formatter
  const fmtM = (v: number) => v >= 1e6 ? `{{CURRENCY_CODE}} ${(v / 1e6).toFixed(0)}M` : `{{CURRENCY_CODE}} ${(v / 1e3).toFixed(0)}K`;
  const fmtMTooltip = (v: number) => `{{CURRENCY_CODE}} ${(v / 1e6).toFixed(1)}M`;

  return (
    <>
      <PageHeader title={MODULE_TITLE} subtitle={MODULE_SUBTITLE} badge="AI-Augmented" sticky />
      <DimensionSelectors />
      <PageDashboard pageSlug={MODULE_SLUG} />

      {/* KPI Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "var(--space-5)", margin: "var(--space-5) 0" }}>
        {kpiValues.map((kpi, i) => (
          <KpiCard key={i} label={kpi.label} value={kpi.value} delta={kpi.delta} deltaLabel="vs PY" status={kpi.status} sparkData={kpi.sparkData} />
        ))}
      </div>

      {/* AI Insight Card */}
      <div className="insight-card" style={{ background: "var(--bg-card)", borderRadius: "var(--radius-md)", padding: "16px 20px", marginBottom: "var(--space-5)", borderLeft: "3px solid var(--accent)", boxShadow: "var(--shadow-sm)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
          <span style={{ background: "var(--ai-gradient)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", fontSize: 13, fontWeight: 700 }}>✦ AI Insight — {MODULE_TITLE}</span>
        </div>
        <p style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.7 }}>{MODULE_INSIGHT}</p>
        <div style={{ marginTop: 10, padding: "8px 14px", background: "rgba(30,95,160,0.04)", borderRadius: "var(--radius-sm)", display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: "var(--accent)" }}>Recommended:</span>
          <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>{MODULE_RECOMMENDATION}</span>
        </div>
      </div>

      {/* Chart */}
      <ChartCard title={MODULE_TITLE + " — Trend"} subtitle="Actuals + Forecast" chartId={`${MODULE_SLUG}-main`} defaultType={MODULE_CHART_DEFAULT} height={300} seriesNames={MODULE_CHART_SERIES}>
        {(series: SeriesConfig[], showLabels: boolean, h: number, globalType: ChartType, labelCfg: any) => (
          <MultiChart data={chartData} series={series} globalType={globalType} height={h} xKey="name" labelConfig={labelCfg} yTickFormatter={fmtM} tooltipFormatter={fmtMTooltip} />
        )}
      </ChartCard>

      {/* Tab Toggle */}
      <div style={{ margin: "var(--space-5) 0 var(--space-3)" }}>
        <SegmentedToggle options={TABS} value={activeTab} onChange={setActiveTab} />
      </div>

      {/* Tab 1 — Summary: Planning Grid + Narrative */}
      {activeTab === "summary" && (
        <>
          <TimePlanningGrid
            rows={rows}
            periods={periods}
            currency="{{CURRENCY_CODE}}"
            onCellChange={handleCellChange}
            onDrillDown={handleDrillDown}
          />
          <div style={{ marginTop: "var(--space-5)" }}>
            <GenerateNarrative phase={MODULE_SLUG} phaseName={MODULE_TITLE} proposals={proposals} />
          </div>
        </>
      )}

      {/* Tab 2 — Detail: Bar chart breakdown + individual rows */}
      {activeTab === "detail" && (
        <>
          <ChartCard title={MODULE_TITLE + " — Breakdown"} subtitle="Component comparison" chartId={`${MODULE_SLUG}-detail`} defaultType="heatmap" height={320} seriesNames={MODULE_CHART_SERIES}>
            {(series: SeriesConfig[], showLabels: boolean, h: number, globalType: ChartType, labelCfg: any) => (
              <MultiChart data={chartData} series={series} globalType={globalType} height={h} xKey="name" labelConfig={labelCfg} yTickFormatter={fmtM} tooltipFormatter={fmtMTooltip} />
            )}
          </ChartCard>
          <TimePlanningGrid
            rows={rows.filter(r => !r.isGroup)}
            periods={periods}
            currency="{{CURRENCY_CODE}}"
            onCellChange={handleCellChange}
            onDrillDown={handleDrillDown}
          />
        </>
      )}

      {/* Tab 3 — Trend: Area chart + full grid */}
      {activeTab === "trend" && (
        <>
          <ChartCard title={MODULE_TITLE + " — Trend"} subtitle="12-month rolling" chartId={`${MODULE_SLUG}-trend`} defaultType="stacked-area" height={320} seriesNames={MODULE_CHART_SERIES}>
            {(series: SeriesConfig[], showLabels: boolean, h: number, globalType: ChartType, labelCfg: any) => (
              <MultiChart data={chartData} series={series} globalType={globalType} height={h} xKey="name" labelConfig={labelCfg} yTickFormatter={fmtM} tooltipFormatter={fmtMTooltip} />
            )}
          </ChartCard>
          <TimePlanningGrid
            rows={rows}
            periods={periods}
            currency="{{CURRENCY_CODE}}"
            onCellChange={handleCellChange}
            onDrillDown={handleDrillDown}
          />
        </>
      )}

      {/* Drill-Down Panel */}
      {drillState && <DrillDownPanel {...drillState} onClose={() => setDrillState(null)} />}

      {/* Agent Panel */}
      <AgentPanel
        proposals={proposals}
        onAccept={handleAcceptProposal}
        onReject={handleRejectProposal}
        agentName={MODULE_AGENT_NAME}
        phaseName={MODULE_PHASE_NAME}
      />
    </>
  );
}

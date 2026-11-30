// ═══════════════════════════════════════════════════════════════
// CFO Morning Cockpit — Executive Dashboard
// Snowflake-first: all KPIs fetched from /api/executive
// ═══════════════════════════════════════════════════════════════
"use client";
import { fmtMoney, fmtMoneyM } from "@/lib/utils";
import type { CubeKpis } from "@/lib/data-cube";
import { useEffect, useMemo, useState } from "react";
import { useApp, PHASES } from "@/lib/context";
import { usePlanning, useEffectiveEntityFilter, AOP_REVENUE, KPI4_DEF } from "@/lib/planning-context";
import { DimensionSelectors } from "@/components/dimension-selectors";
import { CockpitKpiRow, CockpitKpiData } from "@/components/cockpit-kpi-row";
import { CompactStepper } from "@/components/compact-stepper";
import { Tier2WhatChanged } from "@/components/tier2-what-changed";
import { AICommandCenter } from "@/components/ai-command-center";
import { WhatChangedBanner } from "@/components/what-changed-banner";
import { CfoAdvisorPanel } from "@/components/cfo-advisor-panel";
import { DashboardGrid } from "@/components/dashboard-grid";
import { PageHeader } from "@/components/page-header";
import { LayoutGrid } from "lucide-react";
import { fmtEurB, fmtPct } from "@/lib/data-cube";
import { FilterContext } from "@/lib/card-registry";
import { apiFetch } from "@/lib/api-fetch";
import { queryStatements } from "@/lib/statement-cube";
import { CONFIG } from "@/lib/industry-config-data";
import { CURRENCY_CODE, REVENUE_LABEL } from "@/lib/planning-constants";

interface ExecData {
  total_net_revenue: number;
  organic_growth_pct: number;
  gross_margin_pct: number;
  ebit_margin_pct: number;
  aop_delta_pct: number;
  monthly_trend: { month: string; net_revenue: number }[];
}

export default function CommandCenterPage() {
  const { currentPhase } = useApp();
  const [dashMode, setDashMode] = useState(false);
  const {
    selectedEntities, selectedBusinessUnits, selectedProducts, selectedChannels,
  } = usePlanning();
  const effectiveEntities = useEffectiveEntityFilter();

  const [exec, setExec] = useState<ExecData | null>(null);
  useEffect(() => {
    apiFetch<ExecData>("/api/executive").then(d => { if (d) setExec(d); });
  }, []);

  // Primary source: statement cube (client-side, always available), filtered by entity / format.
  // Values in currency millions to match the /api/executive contract.
  const stmt = useMemo(() => {
    const f = { entities: effectiveEntities.filter(e => e !== "ALL").length ? effectiveEntities.filter(e => e !== "ALL") : ["ALL"], brands: selectedBusinessUnits.includes("ALL") ? ["ALL"] : selectedBusinessUnits };
    const v = (version: string) => queryStatements({ ...f, version });
    return { rf: v("reforecast-q3"), bud: v("aop-fy26"), act: v("actuals") };
  }, [effectiveEntities, selectedBusinessUnits]);
  const pct = (n: number, d: number) => d ? n / d * 100 : 0;
  const rev = (stmt.rf["rev"] || 0) / 1e6 || (exec?.total_net_revenue ?? 0);
  const revBud = (stmt.bud["rev"] || 0) / 1e6;
  const revAct = (stmt.act["rev"] || 0) / 1e6;
  const grossMarginPct = pct(stmt.rf["gp"] || 0, stmt.rf["rev"] || 0);
  const ebitMarginPct = pct(stmt.rf["ebit"] || 0, stmt.rf["rev"] || 0);
  const organicGrowth = Math.round(pct(rev - revAct, revAct) * 10) / 10;
  const aopDelta = Math.round((ebitMarginPct - pct(stmt.bud["ebit"] || 0, stmt.bud["rev"] || 0)) * 10) / 10;
  const wasteMdPct = pct(-(stmt.rf["cogs-oh"] || 0), stmt.rf["rev"] || 0);
  // KPI 4 follows its configured format: "pct" KPIs keep the overhead ratio; volume KPIs (e.g. mmboe/d)
  // have no statement account, so they track the configured target scaled by forecast-vs-budget revenue.
  const kpi4IsPct = (KPI4_DEF.format ?? "pct") === "pct";
  const kpi4Num = kpi4IsPct ? wasteMdPct : (KPI4_DEF.target ?? 0) * ((stmt.rf["rev"] || 0) / ((stmt.bud["rev"] || 0) || 1));
  const trend = exec?.monthly_trend ?? [];

  const sparkRevenue = useMemo(() => trend.length >= 6 ? trend.slice(-6).map(t => t.net_revenue / 1000) : [revAct, (revAct * 3 + rev) / 4, (revAct + rev) / 2, (revAct + rev * 3) / 4, rev, rev].map(v => Math.round(v / 10) / 100), [trend, rev, revAct]);

  const cockpitKpis: CockpitKpiData = useMemo(() => ({
    netRevenue: fmtMoneyM(rev),
    netRevenueDelta: organicGrowth,
    netRevenueSparkData: sparkRevenue,
    grossMargin: `${grossMarginPct.toFixed(1)}%`,
    grossMarginDelta: Math.round((grossMarginPct - pct(stmt.act["gp"] || 0, stmt.act["rev"] || 0)) * 10) / 10,
    grossMarginSparkData: [grossMarginPct + 0.2, grossMarginPct + 0.1, grossMarginPct, grossMarginPct - 0.1, grossMarginPct, grossMarginPct].map(v => Math.round(v * 10) / 10),
    ebitMargin: `${ebitMarginPct.toFixed(1)}%`,
    ebitMarginDelta: aopDelta,
    ebitMarginSparkData: [ebitMarginPct - 0.3, ebitMarginPct - 0.2, ebitMarginPct - 0.1, ebitMarginPct, ebitMarginPct, ebitMarginPct].map(v => Math.round(v * 10) / 10),
    forecastAccuracy: "96.4%",
    forecastAccuracyDelta: 1.5,
    forecastAccuracySparkData: [92.1, 93.4, 94.2, 95.0, 95.8, 96.4],
    kpi4Value: kpi4IsPct ? `${kpi4Num.toFixed(1)}%` : kpi4Num.toFixed(kpi4Num >= 100 ? 0 : 2),
    kpi4ValueDelta: Math.round((kpi4IsPct ? kpi4Num - (KPI4_DEF.target ?? 2.9) : (kpi4Num / ((KPI4_DEF.target ?? 0) || 1) - 1) * 100) * 10) / 10,
    kpi4ValueSparkData: (kpi4IsPct ? [3.1, 3.0, 2.9, 2.8, 2.9] : [1.01, 1.0, 0.99, 0.98, 0.97].map(f => Math.round((KPI4_DEF.target ?? 0) * f * 100) / 100)).concat(Math.round(kpi4Num * 100) / 100),
  }), [rev, grossMarginPct, ebitMarginPct, organicGrowth, aopDelta, sparkRevenue, wasteMdPct, kpi4Num, kpi4IsPct, stmt]);

  const kpis = useMemo(() => ({
    totalRevenue: rev * 1_000_000,
    totalCases: 0,
    avgUnitPrice: 0,
    totalCOGS: rev * 1_000_000 * (1 - grossMarginPct / 100),
    totalGrossProfit: rev * 1_000_000 * (grossMarginPct / 100),
    grossMarginPct,
    ebitMarginPct,
    totalOpEx: -(stmt.rf["opex-excl"] || 0),
    totalHeadcount: CONFIG.headcount.baseHc,
  } satisfies CubeKpis), [rev, grossMarginPct, ebitMarginPct, stmt]);

  const filteredAop = Math.round(revBud * 1_000_000) || Math.round(AOP_REVENUE);

  // Order follows PHASES.slice(0, 6): executive, targets, revenue, opex, cogs, headcount
  const moduleMetrics = useMemo(() => [
    { metric: fmtMoneyM(rev), label: `${REVENUE_LABEL} (RF)` },
    { metric: fmtMoney(CONFIG.financials.targetRevenue), label: `${REVENUE_LABEL} Target` },
    { metric: `${organicGrowth >= 0 ? "+" : ""}${organicGrowth.toFixed(1)}%`, label: "Like-for-Like" },
    { metric: fmtMoney(-(stmt.rf["opex-excl"] || 0)), label: "Operating Costs" },
    { metric: `${grossMarginPct.toFixed(1)}%`, label: "Gross Margin" },
    { metric: fmtMoneyM(rev * 0.18), label: "OpEx" },
    { metric: "35,000", label: "FTE" },
    { metric: fmtMoneyM(rev * 0.106), label: "CapEx" },
  ], [rev, grossMarginPct]);

  const filterCtx: FilterContext = {
    segment: selectedEntities.includes("ALL") ? "ALL" : selectedEntities[0] || "ALL",
    initiative: selectedBusinessUnits.includes("ALL") ? "ALL" : selectedBusinessUnits[0] || "ALL",
    region: selectedProducts.includes("ALL") ? "ALL" : selectedProducts[0] || "ALL",
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <WhatChangedBanner />

      <PageHeader title="{{COMPANY_FULL}} — Executive Dashboard" subtitle="FY2026 Planning Cycle — Group Consolidation & AI Command Center" badge="Executive" sticky />

      <div className="filter-bar" style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <DimensionSelectors showChannel />
        <button
          onClick={() => setDashMode(d => !d)}
          className={dashMode ? "btn-primary" : "btn-ghost"}
          style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 5, fontSize: 11, padding: "5px 12px", whiteSpace: "nowrap", flexShrink: 0 }}
        >
          <LayoutGrid size={13} /> {dashMode ? "Done" : "Maintain Dashboard"}
        </button>
      </div>

      <CfoAdvisorPanel />
      <CockpitKpiRow data={cockpitKpis} />
      <CompactStepper moduleMetrics={moduleMetrics} />
      <Tier2WhatChanged kpis={kpis} filteredAop={filteredAop} />
      <AICommandCenter filterCtx={filterCtx} />
      {dashMode && <DashboardGrid pageSlug="executive" defaultLayout={[]} customizing={dashMode} />}
    </div>
  );
}

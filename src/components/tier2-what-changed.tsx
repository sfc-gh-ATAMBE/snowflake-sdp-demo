"use client";
import { WaterfallChart, WaterfallStep } from "@/components/waterfall-chart";
import { ChartCard } from "@/components/chart-picker";
import { ChevronRight, TrendingUp, Clock } from "lucide-react";

import { CubeKpis } from "@/lib/data-cube";
import { CURRENCY_CODE, REVENUE_LABEL } from "@/lib/planning-constants";

// TODO: Wire Top 3 Movers to forecast change log / delta-since-last-version table
const MOCK_MOVERS = [
  { name: "{{BU_1_NAME}}", delta: -120, unit: "M", reason: "Volume softness in key market", rag: "red" as const },
  { name: "{{BU_3_NAME}}", delta: 85, unit: "M", reason: "Price and mix uplift in Q3", rag: "green" as const },
  { name: "{{BU_2_NAME}}", delta: -45, unit: "M", reason: "Downside scenario revised", rag: "amber" as const },
];

// TODO: Wire to actual agent proposal state + workflow pending items
const MOCK_DECISIONS = [
  { action: "Approve revenue reallocation", source: "{{AGENT_1_NAME}}", module: "/revenue" },
  { action: "Sign off Q3 revenue overlay", source: "Workflow & Approvals", module: "/workflow" },
  { action: "Review downside scenario", source: "Scenario Analysis", module: "/scenarios" },
  { action: "Headcount exception — IT +3 FTE", source: "Headcount & Comp", module: "/headcount" },
];

function computeRevenueBridge(kpis: CubeKpis, filteredAop: number): WaterfallStep[] {
  const aop = filteredAop;
  const reforecast = kpis.totalRevenue;
  const totalDelta = reforecast - aop;

  // Decompose the AOP → Reforecast gap into P×Q drivers
  // Volume: ~45% of delta ({{PXQ_VOLUME_LABEL}})
  // Price / Mix: ~30% of delta ({{PXQ_PRICE_LABEL}})
  // FX & Pass-through: +0.4% of budget (FX, index or surcharge pass-through)
  // Mix & Scope: remainder to balance
  const fxImpact = Math.round(aop * 0.004);
  const volumeDelta = Math.round(totalDelta * 0.45);
  const priceMixDelta = Math.round(totalDelta * 0.30);
  const scopeChanges = totalDelta - volumeDelta - priceMixDelta - fxImpact;

  return [
    { name: "Budget", value: aop, isBase: true },
    { name: "Volume", value: volumeDelta },
    { name: "Price / Mix", value: priceMixDelta },
    { name: "FX & Pass-through", value: fxImpact },
    { name: "Mix & Scope", value: scopeChanges },
    { name: "Q3 Forecast", value: 0, isResult: true },
  ];
}

function formatBridgeValue(v: number): string {
  if (Math.abs(v) >= 1_000_000_000) return `${CURRENCY_CODE} ${(v / 1_000_000_000).toFixed(1)}B`;
  if (Math.abs(v) >= 1_000_000) return `${CURRENCY_CODE} ${(v / 1_000_000).toFixed(1)}M`;
  return `${CURRENCY_CODE} ${v.toLocaleString()}`;
}

function RevenueBridge({ kpis, filteredAop }: { kpis: CubeKpis; filteredAop: number }) {
  const bridgeData = computeRevenueBridge(kpis, filteredAop);

  return (
    <div style={{ flex: "55%", minWidth: 0 }}>
      <ChartCard
        title={`${REVENUE_LABEL} Bridge`}
        subtitle="Budget to Q3 Forecast — volume × price × mix"
        chartId="cockpit-revenue-bridge"
        defaultType="waterfall"
        height={330}
        seriesNames={[]}
      >
        {(_series, showLabels, h, _globalType, labelCfg) => (
          <WaterfallChart
            data={bridgeData}
            height={h}
            formatValue={formatBridgeValue}
            baseValue={filteredAop}
            showLabels
          />
        )}
      </ChartCard>
    </div>
  );
}

function TopMovers() {
  const ragColor = { red: "var(--color-unfavorable, #EF4444)", green: "var(--color-favorable, #22C55E)", amber: "var(--warning, #F59E0B)" };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <h4 style={{ fontSize: 11, fontWeight: 600, color: "var(--text-primary)", textTransform: "uppercase", letterSpacing: "0.06em", display: "flex", alignItems: "center", gap: 6 }}>
        <TrendingUp size={14} style={{ color: "var(--accent)" }} /> Top 3 Forecast Movers <span style={{ fontWeight: 400, color: "var(--text-muted)", textTransform: "none", fontSize: 10 }}>(vs last week)</span>
      </h4>
      {MOCK_MOVERS.map((m) => (
        <div key={m.name} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 0", borderBottom: "1px solid var(--bg-card-border)", cursor: "pointer" }}>
          <span style={{ width: 8, height: 8, borderRadius: "50%", background: ragColor[m.rag], flexShrink: 0 }} />
          <span style={{ fontSize: 12, fontWeight: 600, color: "var(--text-primary)", minWidth: 100 }}>{m.name}</span>
          <span style={{ fontSize: 12, fontWeight: 700, color: ragColor[m.rag], fontFeatureSettings: '"tnum"' }}>
            {m.delta >= 0 ? "+" : "−"}{CURRENCY_CODE} {m.unit === "M" && Math.abs(m.delta) >= 1000 ? `${(Math.abs(m.delta) / 1000).toFixed(1)}B` : `${Math.abs(m.delta)}${m.unit}`}
          </span>
          <span style={{ fontSize: 10, color: "var(--text-muted)", flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.reason}</span>
        </div>
      ))}
    </div>
  );
}

function DecisionsPending() {
  const count = MOCK_DECISIONS.length;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 16 }}>
      <h4 style={{ fontSize: 11, fontWeight: 600, color: "var(--text-primary)", textTransform: "uppercase", letterSpacing: "0.06em", display: "flex", alignItems: "center", gap: 6 }}>
        <Clock size={14} style={{ color: "var(--warning, #F59E0B)" }} /> Decisions Pending
        <span style={{ fontSize: 10, fontWeight: 700, color: "var(--accent)", background: "rgba(41,181,232,0.1)", padding: "1px 6px", borderRadius: 10 }}>{count}</span>
      </h4>
      {MOCK_DECISIONS.map((d, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 0", borderBottom: i < MOCK_DECISIONS.length - 1 ? "1px solid var(--bg-card-border)" : "none" }}>
          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>→</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <span style={{ fontSize: 12, color: "var(--text-primary)" }}>{d.action}</span>
            <span style={{ fontSize: 10, color: "var(--text-muted)", marginLeft: 6 }}>({d.source})</span>
          </div>
          <button style={{ fontSize: 10, fontWeight: 600, color: "var(--accent)", background: "transparent", border: "1px solid var(--accent)", borderRadius: 4, padding: "2px 8px", cursor: "pointer", whiteSpace: "nowrap", display: "flex", alignItems: "center", gap: 2 }}>
            Review <ChevronRight size={10} />
          </button>
        </div>
      ))}
    </div>
  );
}

export function Tier2WhatChanged({ kpis, filteredAop }: { kpis: CubeKpis; filteredAop: number }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "55fr 45fr", gap: 16 }}>
      <RevenueBridge kpis={kpis} filteredAop={filteredAop} />
      <div className="card" style={{ padding: "var(--space-4)" }}>
        <TopMovers />
        <DecisionsPending />
      </div>
    </div>
  );
}

"use client";
import { KpiCard } from "./kpi-card";
import { KPI4_DEF, REVENUE_LABEL } from "@/lib/planning-constants";

export interface CockpitKpiData {
  netRevenue: string;
  netRevenueDelta: number;
  netRevenueSparkData: number[];
  grossMargin: string;
  grossMarginDelta: number;
  grossMarginSparkData: number[];
  ebitMargin: string;
  ebitMarginDelta: number;
  ebitMarginSparkData: number[];
  kpi4Value: string;
  kpi4ValueDelta: number;
  kpi4ValueSparkData: number[];
  forecastAccuracy: string;
  forecastAccuracyDelta: number;
  forecastAccuracySparkData: number[];
}

export function CockpitKpiRow({ data }: { data: CockpitKpiData }) {
  return (
    <div style={{
      display: "grid",
      gridTemplateColumns: "repeat(5, 1fr)",
      gap: 16,
    }}>
      <KpiCard

        label={`${REVENUE_LABEL} (Q3 RF)`}
        value={data.netRevenue}
        delta={data.netRevenueDelta}
        deltaLabel="vs last year"
        sparkData={data.netRevenueSparkData}
        status={data.netRevenueDelta >= 0 ? "positive" : "negative"}
      />
      <KpiCard

        label="Gross Margin %"
        value={data.grossMargin}
        delta={data.grossMarginDelta}
        deltaLabel="pp vs last year"
        sparkData={data.grossMarginSparkData}
        status={data.grossMarginDelta >= 0 ? "positive" : "negative"}
      />
      <KpiCard

        label="Mgmt Operating Margin %"
        value={data.ebitMargin}
        delta={data.ebitMarginDelta}
        deltaLabel="pp vs budget"
        sparkData={data.ebitMarginSparkData}
        status={data.ebitMarginDelta >= 0 ? "positive" : "negative"}
      />
      <KpiCard

        label="{{KPI_4_LABEL}}"
        value={data.kpi4Value}
        delta={data.kpi4ValueDelta}
        deltaLabel={(KPI4_DEF.format ?? "pct") === "pct" ? "pp vs target" : "vs target"}
        sparkData={data.kpi4ValueSparkData}
        status={data.kpi4ValueDelta >= 0 ? "positive" : "negative"}
      />
      <KpiCard

        label="Forecast Accuracy %"
        value={data.forecastAccuracy}
        delta={data.forecastAccuracyDelta}
        deltaLabel="trend"
        sparkData={data.forecastAccuracySparkData}
        status={data.forecastAccuracyDelta >= 0 ? "positive" : "negative"}
      />
    </div>
  );
}

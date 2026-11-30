"use client";
import Link from "next/link";
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, Legend, CartesianGrid, BarChart } from "recharts";
import { PageHeader, Card, Kpi, Loading, ErrorNote, Badge, th, thL, td, tdL, toneColor, varTone, Note } from "@/components/ui";
import { useApi, fmtB, fmtM, fmtPct, fmtNum, fmtSignedM } from "@/lib/client";
import { monthLabel, CLOSE_MONTH } from "@/lib/dims";

type Exec = {
  kpis: { fy27ProductRev: number; fy27Plan: number; fy27Jul: number; ytdProductRev: number; ytdGrowth: number; opMarginWf: number; opMarginPlan: number; grossMarginWf: number; opexPctWf: number; opexPctPlan: number; hcNow: number; hcEnd: number; openReqs: number };
  quarters: { quarter: string; actual: number | null; forecast: number | null; plan: number | null }[];
  fnOpex: { fn: string; plan: number; forecast: number }[];
  julyVariances: { cc: string; cat: string; fn: string; actual: number; forecast: number; variance: number }[];
  julyRevVariance: number;
  submissions: Record<string, number>;
};

export default function ExecutivePage() {
  const { data, error } = useApi<Exec>("/api/exec");
  if (error) return <ErrorNote error={error} />;
  if (!data) return <Loading />;
  const k = data.kpis;
  const toM = (v: number | null) => v == null ? null : Math.round(v / 1e6);
  return (
    <>
      <PageHeader title="Executive Dashboard" subtitle={`FY27 Working Forecast (Aug cycle) - ${monthLabel(CLOSE_MONTH)} close in progress`} badge="FY27" />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 14 }}>
        <Kpi label="FY27 product revenue (WF)" value={fmtB(k.fy27ProductRev)} sub={`${fmtPct(k.fy27ProductRev / k.fy27Plan - 1)} vs plan, ${fmtSignedM(k.fy27ProductRev - k.fy27Jul, 0)} vs Jul Fcst`} tone="good" />
        <Kpi label="YTD product revenue (actual)" value={fmtB(k.ytdProductRev)} sub={`${fmtPct(k.ytdGrowth)} year over year`} tone="good" />
        <Kpi label="FY27 GAAP operating margin" value={`${(k.opMarginWf * 100).toFixed(1)}%`} sub={`${((k.opMarginWf - k.opMarginPlan) * 100 >= 0 ? "+" : "")}${((k.opMarginWf - k.opMarginPlan) * 100).toFixed(1)} pts vs plan; GM ${(k.grossMarginWf * 100).toFixed(1)}%`} tone={k.opMarginWf >= k.opMarginPlan ? "good" : "bad"} />
        <Kpi label="Headcount" value={fmtNum(k.hcNow)} sub={`FY-end forecast ${fmtNum(k.hcEnd)} (${fmtNum(k.openReqs)} open reqs)`} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 2fr) minmax(0, 1fr)", gap: 14 }}>
        <Card title="Product revenue by quarter ($M)">
          <ResponsiveContainer width="100%" height={280}>
            <ComposedChart data={data.quarters.map(q => ({ ...q, actual: toM(q.actual), forecast: toM(q.forecast), plan: toM(q.plan) }))}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eef0f3" />
              <XAxis dataKey="quarter" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => `$${fmtNum(v)}M`} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="actual" name="Actual" fill="#1E5FA0" radius={[3, 3, 0, 0]} />
              <Bar dataKey="forecast" name="Working forecast" fill="#7BAFD4" radius={[3, 3, 0, 0]} />
              <Line dataKey="plan" name="Plan" stroke="#D97706" strokeWidth={2} dot={{ r: 3 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </Card>
        <Card title="FY27 opex by function ($M)" right={<span style={{ fontSize: 11, color: "var(--text-muted)" }}>Opex {(k.opexPctWf * 100).toFixed(1)}% of revenue (plan {(k.opexPctPlan * 100).toFixed(1)}%)</span>}>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data.fnOpex.map(f => ({ fn: f.fn.replace(" & ", " & "), plan: toM(f.plan), forecast: toM(f.forecast) }))} layout="vertical" margin={{ left: 40 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eef0f3" />
              <XAxis type="number" tick={{ fontSize: 11 }} />
              <YAxis type="category" dataKey="fn" tick={{ fontSize: 10 }} width={110} />
              <Tooltip formatter={(v: number) => `$${fmtNum(v)}M`} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="plan" name="Plan" fill="#A5C8E4" />
              <Bar dataKey="forecast" name="Working forecast" fill="#1E5FA0" />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 2fr) minmax(0, 1fr)", gap: 14 }}>
        <Card title={`Largest ${monthLabel(CLOSE_MONTH)} opex variances vs Jul Forecast`} right={<Link href="/bva" style={{ fontSize: 12, color: "var(--accent)" }}>Open Budget vs Actual</Link>}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr><th style={thL}>Cost center</th><th style={thL}>Category</th><th style={th}>Actual</th><th style={th}>Forecast</th><th style={th}>Variance</th></tr></thead>
            <tbody>{data.julyVariances.map((v, i) => (
              <tr key={i}><td style={tdL}>{v.cc}</td><td style={tdL}>{v.cat}</td><td style={td}>{fmtM(v.actual)}</td><td style={td}>{fmtM(v.forecast)}</td>
                <td style={{ ...td, color: toneColor(varTone(v.variance, true)), fontWeight: 600 }}>{fmtSignedM(v.variance)}</td></tr>
            ))}</tbody>
          </table>
          <Note>Product revenue in {monthLabel(CLOSE_MONTH)} came in {fmtSignedM(data.julyRevVariance)} vs the Jul Forecast.</Note>
        </Card>
        <Card title="Aug forecast cycle" right={<Link href="/workflow" style={{ fontSize: 12, color: "var(--accent)" }}>Workflow</Link>}>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 13 }}>
            {(["Approved", "Submitted", "Draft", "Returned"] as const).map(s => (
              <div key={s} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <Badge tone={s === "Approved" ? "good" : s === "Submitted" ? "info" : s === "Returned" ? "bad" : "neutral"}>{s}</Badge>
                <span className="tnum" style={{ fontWeight: 600, whiteSpace: "nowrap" }}>{data.submissions[s] ?? 0} departments</span>
              </div>
            ))}
            <Note>Jul Forecast is locked. The working forecast is open for department submissions before the Aug lock.</Note>
          </div>
        </Card>
      </div>
    </>
  );
}

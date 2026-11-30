"use client";
import { useState } from "react";
import { PageHeader, Card, Loading, ErrorNote, Select, th, thL, td, tdL, Note, toneColor, varTone, Badge } from "@/components/ui";
import { useApi, useVersions, fmtNum, fmtPct } from "@/lib/client";
import { VERSIONS } from "@/lib/dims";

type Line = { id: string; label: string; bold?: boolean; cost?: boolean };
type Pnl = { fy: number; version: string; compare: string; lines: Line[]; main: { quarters: Record<string, number>[]; fy: Record<string, number> }; cmp: { quarters: Record<string, number>[]; fy: Record<string, number> }; quarterStatus: string[] };

const VERSIONS_FOR: Record<number, string[]> = { 25: ["ACT"], 26: ["ACT", "PLAN_FY26"], 27: ["WF", "FC_JUL26", "FC_JUN26", "FC_MAY26", "PLAN_FY27"] };

export default function FinancialStatementsPage() {
  const [fy, setFy] = useState("27");
  const [version, setVersion] = useState("WF");
  const [compare, setCompare] = useState("PLAN_FY27");
  const existing = useVersions();
  const opts = VERSIONS_FOR[Number(fy)].concat(fy === "27" && existing?.some(x => x.id === "FC_AUG26") ? ["FC_AUG26"] : []);
  const v = opts.includes(version) ? version : opts[0];
  const cmpOpts = opts;
  const c = cmpOpts.includes(compare) ? compare : cmpOpts[cmpOpts.length - 1];
  const { data, error } = useApi<Pnl>(`/api/pnl?fy=${fy}&version=${v}&compare=${c}`, [fy, v, c]);
  const vlabel = (id: string) => VERSIONS.find(x => x.id === id)?.label ?? id;
  return (
    <>
      <PageHeader title="Financial Statements" subtitle="GAAP income statement by fiscal quarter. Balance sheet and cash flow are out of scope, as in Adaptive today." badge="P&L" />
      <div className="filter-bar" style={{ display: "flex", gap: 12 }}>
        <Select label="Fiscal year" value={fy} onChange={setFy} options={[{ value: "27", label: "FY27" }, { value: "26", label: "FY26" }, { value: "25", label: "FY25" }]} />
        <Select label="Version" value={v} onChange={setVersion} options={opts.map(o => ({ value: o, label: vlabel(o) }))} />
        <Select label="Compare to" value={c} onChange={setCompare} options={cmpOpts.map(o => ({ value: o, label: vlabel(o) }))} />
      </div>
      {error ? <ErrorNote error={error} /> : !data ? <Loading /> : (
        <Card title={`FY${data.fy} income statement - ${vlabel(data.version)} ($M)`}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr><th style={thL} />{data.quarterStatus.map((s, i) => <th key={i} style={th}>Q{i + 1}<div><Badge tone={s === "Actual" ? "neutral" : s === "Forecast" ? "info" : "warn"}>{data.version === "ACT" || data.version.startsWith("PLAN") ? (data.version === "ACT" ? "Actual" : "Plan") : s}</Badge></div></th>)}<th style={th}>FY{data.fy}</th><th style={th}>{vlabel(data.compare)}</th><th style={th}>Variance</th><th style={th}>%</th></tr>
            </thead>
            <tbody>
              {data.lines.map(l => {
                const vv = data.main.fy[l.id] - data.cmp.fy[l.id];
                return (
                  <tr key={l.id} style={{ fontWeight: l.bold ? 600 : 400, background: l.bold ? "var(--bg-secondary)" : undefined }}>
                    <td style={tdL}>{l.label}</td>
                    {data.main.quarters.map((q, i) => <td key={i} style={td}>{fmtNum(q[l.id] / 1e6, 1)}</td>)}
                    <td style={{ ...td, fontWeight: 600 }}>{fmtNum(data.main.fy[l.id] / 1e6, 1)}</td>
                    <td style={td}>{fmtNum(data.cmp.fy[l.id] / 1e6, 1)}</td>
                    <td style={{ ...td, color: toneColor(varTone(vv, !!l.cost)) }}>{data.version === data.compare ? "-" : fmtNum(vv / 1e6, 1)}</td>
                    <td style={{ ...td, color: toneColor(varTone(vv, !!l.cost)) }}>{data.version === data.compare || !data.cmp.fy[l.id] ? "-" : fmtPct(vv / Math.abs(data.cmp.fy[l.id]))}</td>
                  </tr>
                );
              })}
              <tr><td style={tdL}>Gross margin</td>{data.main.quarters.map((q, i) => <td key={i} style={td}>{(q.gross_profit / q.revenue * 100).toFixed(1)}%</td>)}<td style={td}>{(data.main.fy.gross_profit / data.main.fy.revenue * 100).toFixed(1)}%</td><td style={td}>{(data.cmp.fy.gross_profit / data.cmp.fy.revenue * 100).toFixed(1)}%</td><td style={td} /><td style={td} /></tr>
              <tr><td style={tdL}>Operating margin</td>{data.main.quarters.map((q, i) => <td key={i} style={td}>{(q.op_income / q.revenue * 100).toFixed(1)}%</td>)}<td style={td}>{(data.main.fy.op_income / data.main.fy.revenue * 100).toFixed(1)}%</td><td style={td}>{(data.cmp.fy.op_income / data.cmp.fy.revenue * 100).toFixed(1)}%</td><td style={td} /><td style={td} /></tr>
            </tbody>
          </table>
          <Note>FY25 and FY26 actuals tie to Snowflake&apos;s reported GAAP results (see data/SOURCES.md). FY27 actuals for Q1-Q2 product revenue tie to reported figures; FY27 opex and all detail below the top line are synthetic.</Note>
        </Card>
      )}
    </>
  );
}

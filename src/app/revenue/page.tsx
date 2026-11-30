"use client";
import { useState, useEffect } from "react";
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from "recharts";
import { PageHeader, Card, Kpi, Loading, ErrorNote, Btn, Select, Segmented, th, thL, td, tdL, Note, toneColor, varTone } from "@/components/ui";
import { useApi, api, fmtM, fmtB, fmtPct, fmtSignedM, fmtNum } from "@/lib/client";
import { SEGMENTS, ENTITIES, monthLabel } from "@/lib/dims";

type Driver = { product: string; label: string; unit: string; julActual: number; julUnits: number; julPrice: number; julForecast: number; julVolumeEffect: number; julPriceEffect: number; trailingGrowth: number; forecastGrowth: number; baselineGrowth: number; fyWf: number; fyPlan: number; fyJul: number; fyPrior: number };
type View = { months: string[]; closeMonth: string; monthly: Record<string, number | string | null>[]; drivers: Driver[]; grid: { product: string; label: string; unit: string; values: { revenue: number; units: number }[] }[]; filtered: boolean };
type Preview = { before: number; after: number; byProduct: { product: string; label: string; before: number; after: number }[]; hostingDelta: number };

export default function RevenuePage() {
  const [seg, setSeg] = useState(""); const [ent, setEnt] = useState("");
  const { data, error, reload } = useApi<View>(`/api/revenue?segment=${seg}&entity=${ent}`, [seg, ent]);
  const [growth, setGrowth] = useState<Record<string, string>>({});
  const [price, setPrice] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState<Preview | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [show, setShow] = useState<"revenue" | "units">("revenue");
  useEffect(() => {
    if (data && !data.filtered && Object.keys(growth).length === 0) {
      setGrowth(Object.fromEntries(data.drivers.map(d => [d.product, (d.forecastGrowth * 100).toFixed(2)])));
      setPrice(Object.fromEntries(data.drivers.map(d => [d.product, "0"])));
    }
  }, [data, growth]);
  if (error) return <ErrorNote error={error} />;
  if (!data) return <Loading />;
  const d = data.drivers;
  const sum = (k: keyof Driver) => d.reduce((s, x) => s + (x[k] as number), 0);
  const fyWf = sum("fyWf"), fyPlan = sum("fyPlan"), fyJul = sum("fyJul"), fyPrior = sum("fyPrior");
  const julVar = sum("julActual") - sum("julForecast");
  const aiShare = (d.find(x => x.product === "AIS")?.fyWf ?? 0) / fyWf;
  const body = () => ({ growth: Object.fromEntries(Object.entries(growth).map(([k, v]) => [k, parseFloat(v) / 100 || 0])), price: Object.fromEntries(Object.entries(price).map(([k, v]) => [k, parseFloat(v) / 100 || 0])) });
  const doPreview = async () => { try { setPreview(await api<Preview>("/api/revenue", { ...body(), apply: false })); setMsg(null); } catch (e) { setMsg((e as Error).message); } };
  const doApply = async () => {
    try { const r = await api<Preview>("/api/revenue", { ...body(), apply: true }); setPreview(null); setMsg(`Working forecast updated: FY27 product revenue ${fmtB(r.after)} (${fmtSignedM(r.after - r.before)}).${r.hostingDelta ? ` Hosting planned as % of revenue moved ${fmtSignedM(r.hostingDelta)}.` : ""}`); setGrowth({}); reload(); }
    catch (e) { setMsg((e as Error).message); }
  };
  const chart = data.monthly.map(m => ({ label: monthLabel(m.month as string), Actual: m.ACT, "Working forecast": m.month as string > data.closeMonth ? m.WF : null, "FY27 Plan": m.PLAN_FY27, "Jul Forecast": m.FC_JUL26, "Prior year": m.PRIOR }));

  return (
    <>
      <PageHeader title="Revenue (Consumption)" subtitle="Product revenue = consumption units x effective price, by product, segment and entity. Actuals through Jul; forecast Aug-Jan." badge="Working Forecast" />
      <div className="filter-bar" style={{ display: "flex", gap: 12 }}>
        <Select label="Segment" value={seg} onChange={setSeg} options={[{ value: "", label: "All segments" }, ...SEGMENTS.map(s => ({ value: s.id, label: s.label }))]} />
        <Select label="Entity" value={ent} onChange={setEnt} options={[{ value: "", label: "All entities" }, ...ENTITIES.map(e => ({ value: e.id, label: e.label }))]} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 14 }}>
        <Kpi label="FY27 product revenue (WF)" value={fmtB(fyWf)} sub={`${fmtPct(fyWf / fyPrior - 1)} vs FY26`} tone="good" />
        <Kpi label="vs FY27 Plan" value={fmtSignedM(fyWf - fyPlan, 0)} sub={`${fmtPct(fyWf / fyPlan - 1)}; vs Jul Fcst ${fmtSignedM(fyWf - fyJul, 0)}`} tone={varTone(fyWf - fyPlan, false)} />
        <Kpi label={`${monthLabel(data.closeMonth)} actual vs Jul Fcst`} value={fmtSignedM(julVar)} sub={`${fmtPct(julVar / sum("julForecast"))}: volume ${fmtSignedM(sum("julVolumeEffect"))}, price ${fmtSignedM(sum("julPriceEffect"))}`} tone={varTone(julVar, false)} />
        <Kpi label="AI Services share of FY27" value={`${(aiShare * 100).toFixed(1)}%`} sub={`${fmtM(d.find(x => x.product === "AIS")?.fyWf ?? 0, 0)} forecast`} />
      </div>
      <Card title="Monthly product revenue ($M)">
        <ResponsiveContainer width="100%" height={280}>
          <ComposedChart data={chart.map(c => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, typeof v === "number" ? Math.round(v / 1e6) : v])))}>
            <CartesianGrid strokeDasharray="3 3" stroke="#eef0f3" />
            <XAxis dataKey="label" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} domain={["auto", "auto"]} />
            <Tooltip formatter={(v: number) => `$${fmtNum(v)}M`} />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <Bar dataKey="Actual" fill="#1E5FA0" radius={[3, 3, 0, 0]} />
            <Bar dataKey="Working forecast" fill="#7BAFD4" radius={[3, 3, 0, 0]} />
            <Line dataKey="FY27 Plan" stroke="#D97706" strokeWidth={2} dot={false} />
            <Line dataKey="Jul Forecast" stroke="#6B7280" strokeDasharray="5 4" dot={false} />
            <Line dataKey="Prior year" stroke="#A5C8E4" dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </Card>
      <Card title="Consumption drivers by product" right={data.filtered ? <span style={{ fontSize: 11, color: "var(--warning)" }}>Clear filters to edit drivers</span> : undefined}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr>
            <th style={thL}>Product</th><th style={th}>{monthLabel(data.closeMonth)} actual</th><th style={th}>vs Jul Fcst</th><th style={th}>Volume / price</th>
            <th style={th}>Trailing 3 mo</th><th style={th}>Baseline</th><th style={th}>Growth / mo</th><th style={th}>Price chg</th><th style={th}>FY27 WF</th>
          </tr></thead>
          <tbody>{d.map(x => (
            <tr key={x.product} className="table-row-hover">
              <td style={tdL}><b>{x.label}</b><div style={{ fontSize: 10, color: "var(--text-muted)" }}>{fmtNum(x.julUnits / 1e6, 1)}M {x.unit} @ ${x.julPrice.toFixed(2)}</div></td>
              <td style={td}>{fmtM(x.julActual)}</td>
              <td style={{ ...td, color: toneColor(varTone(x.julActual - x.julForecast, false)) }}>{fmtSignedM(x.julActual - x.julForecast, 2)}</td>
              <td style={td}>{fmtSignedM(x.julVolumeEffect, 1)} / {fmtSignedM(x.julPriceEffect, 1)}</td>
              <td style={td}>{fmtPct(x.trailingGrowth, 2)}</td>
              <td style={td}><button className="btn-ghost" disabled={data.filtered} style={{ fontSize: 11, padding: "2px 6px" }} title="Use the statistical baseline" onClick={() => setGrowth(g => ({ ...g, [x.product]: (x.baselineGrowth * 100).toFixed(2) }))}>{fmtPct(x.baselineGrowth, 2)}</button></td>
              <td style={td}><input disabled={data.filtered} value={growth[x.product] ?? ""} onChange={e => setGrowth(g => ({ ...g, [x.product]: e.target.value }))} style={{ width: 60, textAlign: "right", fontSize: 12 }} />%</td>
              <td style={td}><input disabled={data.filtered} value={price[x.product] ?? ""} onChange={e => setPrice(g => ({ ...g, [x.product]: e.target.value }))} style={{ width: 50, textAlign: "right", fontSize: 12 }} />%</td>
              <td style={{ ...td, fontWeight: 600 }}>{fmtM(x.fyWf, 0)}</td>
            </tr>
          ))}</tbody>
        </table>
        <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 12 }}>
          <Btn primary disabled={data.filtered} onClick={doPreview}>Preview forecast</Btn>
          {preview && <>
            <span style={{ fontSize: 13 }}>FY27 product revenue {fmtB(preview.before)} to <b>{fmtB(preview.after)}</b> (<span style={{ color: toneColor(varTone(preview.after - preview.before, false)) }}>{fmtSignedM(preview.after - preview.before)}</span>)</span>
            <Btn primary onClick={doApply}>Apply to Working Forecast</Btn><Btn onClick={() => setPreview(null)}>Discard</Btn>
          </>}
        </div>
        {msg && <div style={{ fontSize: 12, marginTop: 8 }}>{msg}</div>}
        <Note>The baseline model is a log-linear trend on the trailing 12 months of actuals, computed locally. On Snowflake this would run as SNOWFLAKE.ML.FORECAST over daily consumption. Growth applies monthly from the {monthLabel(data.closeMonth)} actual. Hosting cost centers planned as % of revenue update automatically.</Note>
      </Card>
      <Card title="Working forecast by product" right={<Segmented value={show} onChange={setShow} options={[{ value: "revenue", label: "Revenue $M" }, { value: "units", label: "Units (M)" }]} />} pad>
        <div style={{ overflow: "auto" }}>
          <table style={{ borderCollapse: "collapse", width: "100%" }}>
            <thead><tr><th style={thL}>Product</th>{data.months.map(m => <th key={m} style={{ ...th, background: m <= data.closeMonth ? "#F3F4F6" : undefined }}>{monthLabel(m)}{m <= data.closeMonth ? " A" : ""}</th>)}<th style={th}>FY27</th></tr></thead>
            <tbody>{data.grid.map(g => (
              <tr key={g.product}><td style={tdL}>{g.label}{show === "units" ? ` (${g.unit})` : ""}</td>
                {g.values.map((v, i) => <td key={i} style={{ ...td, color: data.months[i] <= data.closeMonth ? "var(--text-muted)" : undefined }}>{fmtNum((show === "revenue" ? v.revenue : v.units) / 1e6, 1)}</td>)}
                <td style={{ ...td, fontWeight: 600 }}>{fmtNum(g.values.reduce((s, v) => s + (show === "revenue" ? v.revenue : v.units), 0) / 1e6, 1)}</td></tr>
            ))}</tbody>
          </table>
        </div>
      </Card>
    </>
  );
}

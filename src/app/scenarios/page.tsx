"use client";
import { useEffect, useState } from "react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from "recharts";
import { Trash2, Save } from "lucide-react";
import { PageHeader, Card, Loading, ErrorNote, Btn, th, thL, td, tdL, Note, toneColor, varTone } from "@/components/ui";
import { useApi, useVersions, api, fmtM, fmtSignedM, fmtNum } from "@/lib/client";
import { VERSIONS } from "@/lib/dims";

type Levers = { consumption: number; ai: number; hiring: number; cloudCost: number; marketing: number };
type Line = { id: string; label: string; bold?: boolean; cost?: boolean };
type Run = { base: Record<string, number>; scenario: Record<string, number>; plan: Record<string, number>; lines: Line[]; quarters: { quarter: string; base: number; scenario: number; plan: number }[] };
type Meta = { scenarios: { id: number; name: string; levers: Levers; created_at: string }[]; compare: { lines: Line[]; versions: { id: string; label: string; totals: Record<string, number>; fy: number }[] }; defaults: Levers };

const LEVERS: { key: keyof Levers; label: string; min: number; max: number; step: number; fmt: (v: number) => string; help: string }[] = [
  { key: "consumption", label: "Core consumption growth", min: -0.02, max: 0.02, step: 0.0025, fmt: v => `${v >= 0 ? "+" : ""}${(v * 100).toFixed(2)} pts/mo`, help: "Change to monthly growth for Compute, Storage, Data Transfer" },
  { key: "ai", label: "AI Services growth", min: -0.04, max: 0.08, step: 0.005, fmt: v => `${v >= 0 ? "+" : ""}${(v * 100).toFixed(1)} pts/mo`, help: "Change to monthly AI Services growth" },
  { key: "hiring", label: "Hiring pace", min: 0.5, max: 1.2, step: 0.05, fmt: v => `${Math.round(v * 100)}% of open reqs`, help: "Share of open-req cost realized Aug-Jan" },
  { key: "cloudCost", label: "Cloud unit cost", min: -0.1, max: 0.1, step: 0.01, fmt: v => `${v >= 0 ? "+" : ""}${(v * 100).toFixed(0)}%`, help: "Hosting price per unit of consumption" },
  { key: "marketing", label: "Marketing programs & events", min: -0.3, max: 0.3, step: 0.05, fmt: v => `${v >= 0 ? "+" : ""}${(v * 100).toFixed(0)}%`, help: "Aug-Jan program and event spend" },
];

export default function ScenariosPage() {
  const existing = useVersions();
  const [compareIds, setCompareIds] = useState(["PLAN_FY27", "FC_MAY26", "FC_JUL26", "WF"]);
  const { data: meta, error, reload } = useApi<Meta>(`/api/scenarios?compare=${compareIds.join(",")}`, [compareIds.join(",")]);
  const [levers, setLevers] = useState<Levers>({ consumption: 0, ai: 0, hiring: 1, cloudCost: 0, marketing: 0 });
  const [res, setRes] = useState<Run | null>(null);
  const [name, setName] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => { api<Run>("/api/scenarios", { action: "run", levers }).then(setRes).catch(e => setMsg(e.message)); }, 150);
    return () => clearTimeout(t);
  }, [levers]);
  if (error) return <ErrorNote error={error} />;
  if (!meta || !res) return <Loading />;
  const d = (k: string) => res.scenario[k] - res.base[k];
  const margin = (o: Record<string, number>) => o.op_income / o.revenue;

  return (
    <>
      <PageHeader title="Scenarios" subtitle="What-if levers on top of the Working Forecast, plus side-by-side version comparison" badge="FY27" />
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 2fr)", gap: 14 }}>
        <Card title="Levers">
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {LEVERS.map(l => (
              <div key={l.key}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}><b>{l.label}</b><span className="tnum" style={{ color: "var(--accent)" }}>{l.fmt(levers[l.key])}</span></div>
                <input type="range" className="sim-slider" min={l.min} max={l.max} step={l.step} value={levers[l.key]} onChange={e => setLevers(v => ({ ...v, [l.key]: parseFloat(e.target.value) }))} style={{ width: "100%" }} />
                <div style={{ fontSize: 10, color: "var(--text-muted)" }}>{l.help}</div>
              </div>
            ))}
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <input value={name} onChange={e => setName(e.target.value)} placeholder="Scenario name" style={{ flex: 1, minWidth: 120, fontSize: 12, padding: 6, borderRadius: 6, border: "1px solid var(--bg-card-border)" }} />
              <Btn primary disabled={!name.trim()} onClick={async () => { try { await api("/api/scenarios", { action: "save", name, levers }); setName(""); setMsg("Scenario saved"); reload(); } catch (e) { setMsg((e as Error).message); } }}><Save size={12} /> Save</Btn>
              <Btn onClick={() => setLevers(meta.defaults)}>Reset</Btn>
            </div>
            {msg && <div style={{ fontSize: 12 }}>{msg}</div>}
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, color: "var(--text-muted)", marginBottom: 6 }}>SAVED SCENARIOS</div>
              {meta.scenarios.map(s => (
                <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 0", fontSize: 12 }}>
                  <button className="btn-ghost" style={{ flex: 1, textAlign: "left", fontSize: 12, padding: "4px 8px" }} onClick={() => setLevers(s.levers)}>{s.name}</button>
                  <button className="btn-ghost" style={{ padding: "4px 6px" }} title="Delete" onClick={async () => { await api("/api/scenarios", { action: "delete", id: s.id }); reload(); }}><Trash2 size={12} /></button>
                </div>
              ))}
            </div>
          </div>
        </Card>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <Card title="FY27 P&L: scenario vs working forecast">
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr><th style={thL}>$M</th><th style={th}>FY27 Plan</th><th style={th}>Working forecast</th><th style={th}>Scenario</th><th style={th}>Scenario vs WF</th></tr></thead>
              <tbody>
                {res.lines.map(l => (
                  <tr key={l.id} style={{ fontWeight: l.bold ? 600 : 400, background: l.bold ? "var(--bg-secondary)" : undefined }}>
                    <td style={tdL}>{l.label}</td><td style={td}>{fmtNum(res.plan[l.id] / 1e6, 1)}</td><td style={td}>{fmtNum(res.base[l.id] / 1e6, 1)}</td><td style={td}>{fmtNum(res.scenario[l.id] / 1e6, 1)}</td>
                    <td style={{ ...td, color: toneColor(varTone(d(l.id), !!l.cost)) }}>{Math.abs(d(l.id)) < 5e4 ? "-" : fmtSignedM(d(l.id))}</td>
                  </tr>
                ))}
                <tr><td style={tdL}>Operating margin</td><td style={td}>{(margin(res.plan) * 100).toFixed(1)}%</td><td style={td}>{(margin(res.base) * 100).toFixed(1)}%</td><td style={td}>{(margin(res.scenario) * 100).toFixed(1)}%</td>
                  <td style={{ ...td, color: toneColor(varTone(margin(res.scenario) - margin(res.base), false)) }}>{((margin(res.scenario) - margin(res.base)) * 100).toFixed(1)} pts</td></tr>
              </tbody>
            </table>
            <Note>GAAP basis. Hosting in cost of revenue scales with consumption; the hiring lever uses loaded open-req cost from Headcount Studio.</Note>
          </Card>
          <Card title="Product revenue by quarter ($M)">
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={res.quarters.map(q => ({ q: q.quarter, Plan: Math.round(q.plan / 1e6), "Working forecast": Math.round(q.base / 1e6), Scenario: Math.round(q.scenario / 1e6) }))}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eef0f3" />
                <XAxis dataKey="q" tick={{ fontSize: 11 }} /><YAxis tick={{ fontSize: 11 }} domain={["auto", "auto"]} />
                <Tooltip formatter={(v: number) => `$${fmtNum(v)}M`} /><Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="Plan" fill="#A5C8E4" /><Bar dataKey="Working forecast" fill="#1E5FA0" /><Bar dataKey="Scenario" fill="#2D9A6B" />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </div>
      </div>
      <Card title="Version comparison" right={
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {(existing ?? VERSIONS).filter(v => v.id !== "ACT").map(v => (
            <label key={v.id} style={{ fontSize: 11, display: "flex", gap: 4, alignItems: "center" }}>
              <input type="checkbox" checked={compareIds.includes(v.id)} onChange={e => setCompareIds(ids => e.target.checked ? [...ids, v.id].slice(-4) : ids.filter(i => i !== v.id))} />{v.label}
            </label>
          ))}
        </div>
      }>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr><th style={thL}>$M (fiscal year)</th>{meta.compare.versions.map(v => <th key={v.id} style={th}>{v.label}<div style={{ fontWeight: 400 }}>FY{v.fy}</div></th>)}</tr></thead>
          <tbody>{meta.compare.lines.map(l => (
            <tr key={l.id} style={{ fontWeight: l.bold ? 600 : 400, background: l.bold ? "var(--bg-secondary)" : undefined }}>
              <td style={tdL}>{l.label}</td>{meta.compare.versions.map(v => <td key={v.id} style={td}>{fmtM(v.totals[l.id]).replace("$", "").replace("M", "")}</td>)}
            </tr>
          ))}</tbody>
        </table>
      </Card>
    </>
  );
}

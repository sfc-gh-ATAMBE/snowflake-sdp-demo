"use client";
import { useMemo, useState, Fragment } from "react";
import Link from "next/link";
import { ChevronRight, ChevronDown, Sparkles, Check, X } from "lucide-react";
import { PageHeader, Card, Loading, ErrorNote, Select, Segmented, Btn, Badge, th, thL, td, tdL, Note, toneColor, varTone } from "@/components/ui";
import { useApi, useScope, api, fmtM, fmtK, fmtSignedM } from "@/lib/client";
import { DEPARTMENTS, monthLabel, scopeToParam, ccsInScope, COST_CENTERS } from "@/lib/dims";

type Row = { cc: string; cat: string; ccLabel: string; dept: string; catLabel: string; hc: boolean; values: number[]; plan: number; julFcst: number; method: string; param: number | null };
type Grid = { months: string[]; closeMonth: string; rows: Row[] };
type Change = { cc: string; cat: string; month: string; before: number; after: number };
type Cmd = { ok: boolean; interpretation: string; changes: Change[]; warnings: string[]; applied?: boolean; error?: string };

const METHODS = [
  { value: "manual", label: "Manual" }, { value: "runrate", label: "Run-rate (3 mo)" },
  { value: "trend", label: "Trend (6 mo)" }, { value: "driver", label: "% of revenue" },
];

export default function OpexPage() {
  const { scope } = useScope();
  const sp = scopeToParam(scope);
  const deptsInScope = DEPARTMENTS.filter(d => ccsInScope(scope).some(c => COST_CENTERS.find(x => x.id === c)?.dept === d.id));
  const [dept, setDept] = useState<string>("");
  const effDept = deptsInScope.some(d => d.id === dept) ? dept : "";
  const [kind, setKind] = useState<"all" | "nonhc" | "hc">("all");
  const { data, error, reload } = useApi<Grid>(`/api/opex?scope=${sp}&dept=${effDept}`, [sp, effDept]);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [cmd, setCmd] = useState("");
  const [preview, setPreview] = useState<Cmd | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [edit, setEdit] = useState<{ key: string; value: string } | null>(null);

  const rows = useMemo(() => (data?.rows ?? []).filter(r => kind === "all" || (kind === "hc" ? r.hc : !r.hc)), [data, kind]);
  const byCc = useMemo(() => {
    const m = new Map<string, Row[]>(); for (const r of rows) { if (!m.has(r.cc)) m.set(r.cc, []); m.get(r.cc)!.push(r); } return m;
  }, [rows]);
  if (error) return <ErrorNote error={error} />;
  if (!data) return <Loading />;
  const actualIdx = data.months.map(m => m <= data.closeMonth);
  const fy = (r: Row) => r.values.reduce((a, b) => a + b, 0);
  const total = rows.reduce((s, r) => s + fy(r), 0), totalPlan = rows.reduce((s, r) => s + r.plan, 0), totalJul = rows.reduce((s, r) => s + r.julFcst, 0);
  const autoOpen = byCc.size <= 2;

  const runCmd = async (apply: boolean) => {
    setBusy(true); setMsg(null);
    try {
      const r = await api<Cmd>("/api/opex", { action: "command", text: cmd, scope: sp, apply });
      if (apply) { setPreview(null); setCmd(""); setMsg(`Applied: ${r.interpretation}`); reload(); } else setPreview(r);
    } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  };
  const saveCell = async (r: Row, i: number, v: string) => {
    setEdit(null);
    const n = parseFloat(v.replace(/[$,]/g, "")) * 1000;
    if (!Number.isFinite(n) || Math.round(n) === Math.round(r.values[i])) return;
    try { await api("/api/opex", { action: "cells", scope: sp, edits: [{ cc: r.cc, cat: r.cat, month: data.months[i], amount: n }] }); reload(); }
    catch (e) { setMsg((e as Error).message); }
  };
  const changeMethod = async (r: Row, method: string) => {
    try { const res = await api<{ note: string; changed: number }>("/api/opex", { action: "method", scope: sp, cc: r.cc, cat: r.cat, method }); setMsg(`${r.ccLabel} / ${r.catLabel}: ${res.note} (${res.changed} months updated)`); reload(); }
    catch (e) { setMsg((e as Error).message); }
  };
  const previewDelta = preview?.changes.reduce((s, c) => s + c.after - c.before, 0) ?? 0;

  return (
    <>
      <PageHeader title="OpEx Planning" subtitle="Working Forecast FY27 - cost center x spend category. Actuals through Jul are locked; Aug-Jan are open." badge="Working Forecast" />
      <Card>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <Sparkles size={16} color="var(--accent)" />
          <input value={cmd} onChange={e => setCmd(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && cmd.trim()) runCmd(false); }}
            placeholder='Describe a change, e.g. "set contractors in 4120 from 0.9M to 1.5M per month from Sep" or "cut T&E in Field Sales 10% from Oct"'
            style={{ flex: 1, fontSize: 13, padding: "8px 10px", borderRadius: 8, border: "1px solid var(--bg-card-border)" }} />
          <Btn primary disabled={!cmd.trim() || busy} onClick={() => runCmd(false)}>Preview</Btn>
        </div>
        {preview && (
          <div style={{ marginTop: 12, padding: 12, borderRadius: 8, background: "var(--bg-secondary)" }}>
            <div style={{ fontSize: 13, fontWeight: 600 }}>{preview.interpretation}</div>
            {preview.warnings.map((w, i) => <div key={i} style={{ fontSize: 12, color: "var(--warning)", marginTop: 4 }}>{w}</div>)}
            {preview.changes.length > 0 && (
              <>
                <div style={{ fontSize: 12, color: "var(--text-muted)", margin: "8px 0" }}>{preview.changes.length} cells, net change <b style={{ color: toneColor(varTone(previewDelta, true)) }}>{fmtSignedM(previewDelta, 2)}</b> for FY27</div>
                <div style={{ maxHeight: 180, overflow: "auto" }}>
                  <table style={{ borderCollapse: "collapse", width: "100%" }}>
                    <thead><tr><th style={thL}>Cost center</th><th style={thL}>Month</th><th style={th}>Before</th><th style={th}>After</th></tr></thead>
                    <tbody>{preview.changes.map((c, i) => <tr key={i}><td style={tdL}>{c.cc}</td><td style={tdL}>{monthLabel(c.month)}</td><td style={td}>{fmtK(c.before)}</td><td style={td}>{fmtK(c.after)}</td></tr>)}</tbody>
                  </table>
                </div>
              </>
            )}
            <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
              <Btn primary disabled={!preview.ok || !preview.changes.length || busy} onClick={() => runCmd(true)}><Check size={13} /> Apply to forecast</Btn>
              <Btn onClick={() => setPreview(null)}><X size={13} /> Discard</Btn>
            </div>
          </div>
        )}
        {msg && <div style={{ fontSize: 12, marginTop: 8, color: "var(--text-secondary)" }}>{msg}</div>}
      </Card>

      <div className="filter-bar" style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <Select label="Department" value={effDept} onChange={setDept} options={[{ value: "", label: "All in scope" }, ...deptsInScope.map(d => ({ value: d.id, label: d.label }))]} />
        <Segmented value={kind} onChange={setKind} options={[{ value: "all", label: "All spend" }, { value: "nonhc", label: "Non-headcount" }, { value: "hc", label: "Headcount" }]} />
        <span style={{ marginLeft: "auto", fontSize: 12, color: "var(--text-muted)" }}>
          FY27 <b className="tnum" style={{ color: "var(--text-primary)" }}>{fmtM(total)}</b> | vs plan <b style={{ color: toneColor(varTone(total - totalPlan, true)) }}>{fmtSignedM(total - totalPlan)}</b> | vs Jul Fcst <b style={{ color: toneColor(varTone(total - totalJul, true)) }}>{fmtSignedM(total - totalJul)}</b>
        </span>
      </div>

      <Card pad={false}>
        <div className="custom-scroll" style={{ overflow: "auto", maxHeight: "calc(100vh - 330px)" }}>
          <table style={{ borderCollapse: "collapse", width: "100%" }}>
            <thead>
              <tr>
                <th style={{ ...thL, minWidth: 260, left: 0, zIndex: 3 }}>Cost center / category ($K)</th>
                <th style={thL}>Method</th>
                {data.months.map((m, i) => <th key={m} style={{ ...th, background: actualIdx[i] ? "#F3F4F6" : "var(--bg-card)" }}>{monthLabel(m)}{actualIdx[i] ? " A" : ""}</th>)}
                <th style={th}>FY27</th><th style={th}>Plan</th><th style={th}>vs Plan</th>
              </tr>
            </thead>
            <tbody>
              {[...byCc.entries()].map(([cc, rs]) => {
                const isOpen = autoOpen || open.has(cc);
                const sums = data.months.map((_, i) => rs.reduce((s, r) => s + r.values[i], 0));
                const fyT = sums.reduce((a, b) => a + b, 0), planT = rs.reduce((s, r) => s + r.plan, 0);
                return (
                  <Fragment key={cc}>
                    <tr style={{ background: "var(--bg-secondary)", cursor: "pointer" }} onClick={() => setOpen(s => { const n = new Set(s); n.has(cc) ? n.delete(cc) : n.add(cc); return n; })}>
                      <td style={{ ...tdL, fontWeight: 600, position: "sticky", left: 0, zIndex: 1, background: "var(--bg-secondary)" }}><span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>{isOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}{rs[0].ccLabel}</span></td>
                      <td style={tdL} />
                      {sums.map((v, i) => <td key={i} style={{ ...td, fontWeight: 600 }}>{Math.round(v / 1e3).toLocaleString()}</td>)}
                      <td style={{ ...td, fontWeight: 700 }}>{Math.round(fyT / 1e3).toLocaleString()}</td>
                      <td style={td}>{Math.round(planT / 1e3).toLocaleString()}</td>
                      <td style={{ ...td, color: toneColor(varTone(fyT - planT, true)) }}>{Math.round((fyT - planT) / 1e3).toLocaleString()}</td>
                    </tr>
                    {isOpen && rs.map(r => {
                      const f = fy(r);
                      return (
                        <tr key={r.cat} className="table-row-hover">
                          <td style={{ ...tdL, paddingLeft: 28, position: "sticky", left: 0, zIndex: 1, background: "var(--bg-card)" }}>{r.catLabel}</td>
                          <td style={tdL}>
                            {r.hc ? <Link href="/headcount" style={{ fontSize: 11 }}><Badge tone="info">Headcount Studio</Badge></Link> : (
                              <select value={r.method} onChange={e => changeMethod(r, e.target.value)} style={{ fontSize: 11, border: "1px solid var(--bg-card-border)", borderRadius: 4, padding: "2px 4px" }}>
                                {METHODS.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                              </select>
                            )}
                          </td>
                          {r.values.map((v, i) => {
                            const key = `${r.cc}|${r.cat}|${i}`; const editable = !actualIdx[i] && !r.hc;
                            if (edit?.key === key) return <td key={i} style={td}><input autoFocus defaultValue={Math.round(v / 1e3)} onBlur={e => saveCell(r, i, e.target.value)} onKeyDown={e => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); if (e.key === "Escape") setEdit(null); }} style={{ width: 70, fontSize: 12, textAlign: "right" }} /></td>;
                            return <td key={i} onClick={() => editable && setEdit({ key, value: String(v) })} title={editable ? "Click to edit" : actualIdx[i] ? "Actual (Workday)" : "Driven by Headcount Studio"}
                              style={{ ...td, background: actualIdx[i] ? "#F9FAFB" : undefined, color: actualIdx[i] ? "var(--text-muted)" : undefined, cursor: editable ? "text" : "default" }}>{Math.round(v / 1e3).toLocaleString()}</td>;
                          })}
                          <td style={{ ...td, fontWeight: 600 }}>{Math.round(f / 1e3).toLocaleString()}</td>
                          <td style={td}>{Math.round(r.plan / 1e3).toLocaleString()}</td>
                          <td style={{ ...td, color: toneColor(varTone(f - r.plan, true)) }}>{Math.round((f - r.plan) / 1e3).toLocaleString()}</td>
                        </tr>
                      );
                    })}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      <Note>Click a forecast cell to edit it. Methods recalculate the open months from actuals: run-rate averages the last 3 actual months, trend fits the last 6, and % of revenue ties spend to the consumption forecast. Headcount rows come from Headcount Studio.</Note>
    </>
  );
}

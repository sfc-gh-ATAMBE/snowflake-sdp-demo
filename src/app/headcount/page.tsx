"use client";
import { useState } from "react";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { Sparkles, Check, X, Pencil } from "lucide-react";
import { PageHeader, Card, Kpi, Loading, ErrorNote, Btn, Badge, th, thL, td, tdL, Note, Select, toneColor, varTone } from "@/components/ui";
import { useApi, useScope, api, fmtM, fmtNum, fmtSignedM, fmtPct } from "@/lib/client";
import { monthLabel, scopeToParam, deptOf } from "@/lib/dims";

type Studio = {
  closeMonth: string; forecastMonths: string[];
  depts: { dept: string; label: string; now: number; yearAgo: number; open: number; fyEnd: number; currentCost: number; modelCost: number }[];
  assumptions: { dept: string; deptLabel: string; key: string; value: number; proposed: number; rationale: string; status: string }[];
  reqs: { req_id: string; cc: string; ccLabel: string; level: string; job_code: string; start_month: string; start_day: number; orig_start: string; base: number; source: string; slipped: boolean }[];
  levels: Record<string, number>;
  monthlyHc: { month: string; hc: number }[];
};
const KEY_LABEL: Record<string, string> = { attrition: "Annual attrition", start_lag: "Open-req start lag", merit: "Merit increase" };
const fmtA = (key: string, v: number) => key === "start_lag" ? `${v} month${v === 1 ? "" : "s"}` : `${(v * 100).toFixed(1)}%`;

export default function HeadcountPage() {
  const { scope } = useScope();
  const sp = scopeToParam(scope);
  const { data, error, reload } = useApi<Studio>(`/api/headcount?scope=${sp}`, [sp]);
  const [cmd, setCmd] = useState("");
  const [preview, setPreview] = useState<{ ok: boolean; interpretation: string } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [editVal, setEditVal] = useState("");
  const [reqDept, setReqDept] = useState("");
  const [busy, setBusy] = useState(false);
  const [allProps, setAllProps] = useState(false);
  if (error) return <ErrorNote error={error} />;
  if (!data) return <Loading />;

  const post = async (body: Record<string, unknown>, okMsg?: string) => {
    setBusy(true);
    try { const r = await api<Record<string, unknown>>("/api/headcount", { ...body, scope: sp }); if (okMsg) setMsg(okMsg); reload(); return r; }
    catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  };
  const runCmd = async (apply: boolean) => {
    const r = await post({ action: "command", text: cmd, apply }) as { ok: boolean; interpretation: string } | undefined;
    if (!r) return;
    if (apply) { setMsg(`Done: ${r.interpretation} Review the pending impact, then apply to the forecast.`); setPreview(null); setCmd(""); } else setPreview(r);
  };
  const tot = data.depts.reduce((a, d) => ({ now: a.now + d.now, yearAgo: a.yearAgo + d.yearAgo, open: a.open + d.open, fyEnd: a.fyEnd + d.fyEnd, cur: a.cur + d.currentCost, model: a.model + d.modelCost }), { now: 0, yearAgo: 0, open: 0, fyEnd: 0, cur: 0, model: 0 });
  const pending = tot.model - tot.cur;
  // Largest headcount-cost impact first: start lags, then attrition gap x department size.
  const impactOf = (a: Studio["assumptions"][number]) => a.key === "start_lag" ? Infinity : Math.abs(a.proposed - a.value) * (data.depts.find(d => d.dept === a.dept)?.now ?? 0);
  const proposed = data.assumptions.filter(a => a.status === "proposed").sort((x, y) => impactOf(y) - impactOf(x));
  const others = data.assumptions.filter(a => a.status !== "proposed" && a.key !== "merit" && !(a.key === "start_lag" && a.value === 0));
  const reqs = data.reqs.filter(r => !reqDept || deptOf(r.cc) === reqDept);

  return (
    <>
      <PageHeader title="Headcount Studio" subtitle="Roster from Workday (synthetic, no names) + open reqs. The system proposes assumptions; you approve, edit or reject them." badge="Working Forecast" />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 14 }}>
        <Kpi label={`Headcount (${monthLabel(data.closeMonth)})`} value={fmtNum(tot.now)} sub={`${fmtPct(tot.now / tot.yearAgo - 1)} year over year`} />
        <Kpi label="Open reqs (Aug-Jan)" value={fmtNum(tot.open)} sub={`${data.reqs.filter(r => r.slipped).length} slipped from earlier start dates`} tone={data.reqs.some(r => r.slipped) ? "bad" : "neutral"} />
        <Kpi label="FY-end headcount (model)" value={fmtNum(tot.fyEnd)} sub="Roster less attrition, plus open reqs" />
        <Kpi label="Aug-Jan headcount cost" value={fmtM(tot.model)} sub={Math.abs(pending) >= 1000 ? `${fmtSignedM(pending, 2)} not yet in forecast` : "In sync with working forecast"} tone={Math.abs(pending) >= 1000 ? varTone(pending, true) : "neutral"} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 3fr) minmax(0, 2fr)", gap: 14 }}>
        <Card title={<span style={{ display: "flex", alignItems: "center", gap: 6 }}><Sparkles size={15} color="var(--accent)" /> Proposed assumptions ({proposed.length})</span>}>
          {proposed.length === 0 && <div style={{ fontSize: 13, color: "var(--text-muted)" }}>No open proposals in this scope.</div>}
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {proposed.slice(0, allProps ? undefined : 4).map(a => {
              const k = `${a.dept}|${a.key}`;
              return (
                <div key={k} style={{ padding: 12, borderRadius: 8, background: "var(--bg-secondary)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>{a.deptLabel}: {KEY_LABEL[a.key]} <span style={{ color: "var(--text-muted)", fontWeight: 400 }}>{fmtA(a.key, a.value)}</span> to <span style={{ color: "var(--accent)" }}>{fmtA(a.key, a.proposed)}</span></div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <Btn small primary disabled={busy} onClick={() => post({ action: "assumption", dept: a.dept, key: a.key, op: "approve" }, `Approved ${KEY_LABEL[a.key].toLowerCase()} for ${a.deptLabel}`)}><Check size={12} /> Approve</Btn>
                      <Btn small onClick={() => { setEditing(k); setEditVal(a.key === "start_lag" ? String(a.proposed) : (a.proposed * 100).toFixed(1)); }}><Pencil size={12} /> Edit</Btn>
                      <Btn small disabled={busy} onClick={() => post({ action: "assumption", dept: a.dept, key: a.key, op: "reject" }, "Proposal rejected")}><X size={12} /> Reject</Btn>
                    </div>
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 4 }}>{a.rationale}</div>
                  {editing === k && (
                    <div style={{ display: "flex", gap: 6, marginTop: 8, alignItems: "center", fontSize: 12 }}>
                      <input value={editVal} onChange={e => setEditVal(e.target.value)} style={{ width: 70, fontSize: 12, padding: 4 }} /> {a.key === "start_lag" ? "months" : "%"}
                      <Btn small primary onClick={() => { const v = parseFloat(editVal); post({ action: "assumption", dept: a.dept, key: a.key, op: "edit", value: a.key === "start_lag" ? v : v / 100 }, "Assumption updated"); setEditing(null); }}>Save</Btn>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {proposed.length > 4 && <button className="btn-ghost" style={{ fontSize: 11, padding: "3px 8px", marginTop: 8 }} onClick={() => setAllProps(v => !v)}>{allProps ? "Show fewer" : `Show ${proposed.length - 4} more`}</button>}
          {others.length > 0 && <Note>In effect: {others.map(a => `${a.deptLabel} ${KEY_LABEL[a.key].toLowerCase()} ${fmtA(a.key, a.value)}${a.status === "rejected" ? " (proposal rejected)" : ""}`).slice(0, 8).join("; ")}{others.length > 8 ? "; ..." : ""}</Note>}
        </Card>
        <Card title="Headcount, trailing 12 months">
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={data.monthlyHc.map(m => ({ ...m, label: monthLabel(m.month) }))}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eef0f3" />
              <XAxis dataKey="label" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} domain={["auto", "auto"]} />
              <Tooltip formatter={(v: number) => fmtNum(v)} />
              <Line dataKey="hc" name="Headcount" stroke="#1E5FA0" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </Card>
      </div>

      <Card>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <Sparkles size={16} color="var(--accent)" />
          <input value={cmd} onChange={e => setCmd(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && cmd.trim()) runCmd(false); }}
            placeholder='e.g. "add IC4 in 4110 starting Nov 15", "add 3 IC3 in 2200 from Oct", "delay Field Sales reqs by 1 month"'
            style={{ flex: 1, fontSize: 13, padding: "8px 10px", borderRadius: 8, border: "1px solid var(--bg-card-border)" }} />
          <Btn primary disabled={!cmd.trim() || busy} onClick={() => runCmd(false)}>Preview</Btn>
        </div>
        {preview && (
          <div style={{ marginTop: 10, padding: 10, borderRadius: 8, background: "var(--bg-secondary)", display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ flex: 1, fontSize: 13 }}>{preview.interpretation}</span>
            <Btn small primary disabled={!preview.ok || busy} onClick={() => runCmd(true)}><Check size={12} /> Confirm</Btn>
            <Btn small onClick={() => setPreview(null)}><X size={12} /> Discard</Btn>
          </div>
        )}
        {msg && <div style={{ fontSize: 12, marginTop: 8, color: "var(--text-secondary)" }}>{msg}</div>}
      </Card>

      <Card title="Departments" right={
        <Btn primary disabled={Math.abs(pending) < 1000 || busy} onClick={async () => {
          const r = await post({ action: "apply" }) as { cells: number; delta: number; skippedApproved: number } | undefined;
          if (r) setMsg(`Working forecast updated: ${r.cells} headcount cells, ${fmtSignedM(r.delta, 2)}.${r.skippedApproved ? ` ${r.skippedApproved} cost centers in approved departments were skipped.` : ""}`);
        }}>Apply to Working Forecast {Math.abs(pending) >= 1000 ? `(${fmtSignedM(pending, 2)})` : ""}</Btn>
      }>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr><th style={thL}>Department</th><th style={th}>HC 12 mo ago</th><th style={th}>HC now</th><th style={th}>Open reqs</th><th style={th}>FY-end HC</th><th style={th}>Aug-Jan cost (forecast)</th><th style={th}>Aug-Jan cost (model)</th><th style={th}>Pending</th></tr></thead>
          <tbody>{data.depts.map(d => (
            <tr key={d.dept} className="table-row-hover"><td style={tdL}>{d.label}</td><td style={td}>{fmtNum(d.yearAgo)}</td><td style={td}>{fmtNum(d.now)}</td><td style={td}>{fmtNum(d.open)}</td><td style={td}>{fmtNum(d.fyEnd)}</td>
              <td style={td}>{fmtM(d.currentCost)}</td><td style={td}>{fmtM(d.modelCost)}</td>
              <td style={{ ...td, color: toneColor(varTone(d.modelCost - d.currentCost, true)) }}>{Math.abs(d.modelCost - d.currentCost) >= 1000 ? fmtSignedM(d.modelCost - d.currentCost, 2) : "-"}</td></tr>
          ))}</tbody>
        </table>
        <Note>Cost = roster base pay x attrition survival + open reqs (prorated from start day), loaded to match benefits, SBC and commissions in the forecast. Departments approved in Workflow are not changed.</Note>
      </Card>

      <Card title={`Open reqs (${reqs.length})`} right={<Select label="Department" value={reqDept} onChange={setReqDept} options={[{ value: "", label: "All" }, ...data.depts.map(d => ({ value: d.dept, label: d.label }))]} />}>
        <div className="custom-scroll" style={{ maxHeight: 360, overflow: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr><th style={thL}>Req</th><th style={thL}>Cost center</th><th style={thL}>Job code</th><th style={th}>Base</th><th style={thL}>Start</th><th style={thL}>Status</th><th style={thL} /></tr></thead>
            <tbody>{reqs.slice(0, 300).map(r => (
              <tr key={r.req_id} className="table-row-hover">
                <td style={tdL}>{r.req_id}</td><td style={tdL}>{r.ccLabel}</td><td style={tdL}>{r.job_code}</td><td style={td}>${fmtNum(r.base / 1e3)}K</td>
                <td style={tdL}>
                  <select value={r.start_month} onChange={e => post({ action: "update-req", id: r.req_id, patch: { start_month: e.target.value } })} style={{ fontSize: 11 }}>
                    {data.forecastMonths.map(m => <option key={m} value={m}>{monthLabel(m)}</option>)}
                  </select>{r.start_day > 1 ? ` day ${r.start_day}` : ""}
                </td>
                <td style={tdL}>{r.slipped ? <Badge tone="warn">Slipped from {monthLabel(r.orig_start)}</Badge> : r.source === "manual" ? <Badge tone="info">Added in Studio</Badge> : <Badge>On plan</Badge>}</td>
                <td style={tdL}><Btn small onClick={() => post({ action: "update-req", id: r.req_id, patch: { status: "cancelled" } }, `Cancelled ${r.req_id}`)}>Cancel</Btn></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </Card>
    </>
  );
}


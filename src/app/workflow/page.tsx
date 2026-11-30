"use client";
import { useState } from "react";
import { Lock, Unlock, Send, Check, Undo2 } from "lucide-react";
import { PageHeader, Card, Loading, ErrorNote, Btn, Badge, th, thL, td, tdL, Note, toneColor, varTone } from "@/components/ui";
import { useApi, api, fmtB, fmtM, fmtSignedM, fmtTs } from "@/lib/client";

type WF = {
  versions: { id: string; label: string; kind: string; status: string; updated_at: string; fy27Revenue: number | null; fy27Opex: number | null }[];
  submissions: { dept: string; label: string; group: string; status: string; updated_at: string; note: string | null; wf: number; jul: number }[];
  audit: { id: number; ts: string; module: string; action: string; detail: string }[];
  wfStatus: string; snapshotExists: boolean;
};
const tone = (s: string) => s === "Approved" || s === "Locked" ? "good" : s === "Submitted" ? "info" : s === "Returned" ? "bad" : s === "Actuals" ? "neutral" : "warn";

export default function WorkflowPage() {
  const { data, error, reload } = useApi<WF>("/api/workflow");
  const [msg, setMsg] = useState<string | null>(null);
  const [returning, setReturning] = useState<string | null>(null);
  const [note, setNote] = useState("");
  if (error) return <ErrorNote error={error} />;
  if (!data) return <Loading />;
  const act = async (body: Record<string, unknown>, ok: string) => { try { await api("/api/workflow", body); setMsg(ok); reload(); } catch (e) { setMsg((e as Error).message); } };
  const approved = data.submissions.filter(s => s.status === "Approved").length;
  const locked = data.wfStatus === "Locked";
  const groups = [...new Set(data.submissions.map(s => s.group))];

  return (
    <>
      <PageHeader title="Workflow & Versions" subtitle="Monthly forecast cycle: departments submit, FP&A approves, the forecast is locked and stored as a version for BvA and reporting" badge={locked ? "Aug Forecast locked" : "Aug cycle open"} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 10 }}>
        {[["Actuals loaded", "Jul preliminary close from Workday", true], ["Working forecast open", "Seeded from Jul Forecast + Jul actuals", true], ["Departments submit", `${data.submissions.filter(s => s.status !== "Draft" && s.status !== "Returned").length} of ${data.submissions.length} submitted`, data.submissions.every(s => s.status === "Submitted" || s.status === "Approved")], ["FP&A approves", `${approved} of ${data.submissions.length} approved`, approved === data.submissions.length], ["Lock forecast", locked ? "Aug Forecast stored" : "Snapshot to versions", locked]].map(([t, s, done], i) => (
          <div key={i} className="kpi-card" style={{ flexDirection: "column", alignItems: "flex-start", gap: 4, padding: 12, borderTop: `3px solid ${done ? "var(--color-favorable)" : "var(--bg-card-border)"}` }}>
            <span style={{ fontSize: 10, color: "var(--text-muted)", fontWeight: 600 }}>STEP {i + 1}</span>
            <span style={{ fontSize: 13, fontWeight: 600 }}>{t as string}</span>
            <span style={{ fontSize: 11, color: "var(--text-muted)" }}>{s as string}</span>
          </div>
        ))}
      </div>
      {msg && <div style={{ fontSize: 13, padding: "8px 12px", borderRadius: 8, background: "var(--bg-hover)" }}>{msg}</div>}
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 3fr) minmax(0, 2fr)", gap: 14, alignItems: "start" }}>
        <Card title="Department submissions - Working Forecast" right={
          locked ? <Btn onClick={() => act({ action: "reopen" }, "Working forecast reopened for the next cycle")}><Unlock size={12} /> Reopen next cycle</Btn>
            : <Btn primary onClick={() => act({ action: "lock", force: approved < data.submissions.length && confirm(`${data.submissions.length - approved} department(s) are not approved. Lock anyway?`) }, "Aug Forecast locked and stored as a version")}><Lock size={12} /> Lock Aug Forecast</Btn>
        }>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr><th style={thL}>Department</th><th style={th}>FY27 opex (WF)</th><th style={th}>vs Jul Fcst</th><th style={thL}>Status</th><th style={thL}>Updated</th><th style={thL} /></tr></thead>
            <tbody>{groups.map(g => [
              <tr key={g}><td colSpan={6} style={{ ...tdL, fontSize: 10, fontWeight: 700, color: "var(--text-muted)", background: "var(--bg-secondary)" }}>{g.toUpperCase()}</td></tr>,
              ...data.submissions.filter(s => s.group === g).map(s => (
                <tr key={s.dept} className="table-row-hover">
                  <td style={tdL}>{s.label}{s.note && <div style={{ fontSize: 11, color: "var(--error)" }}>Returned: {s.note}</div>}</td>
                  <td style={td}>{fmtM(s.wf)}</td>
                  <td style={{ ...td, color: toneColor(varTone(s.wf - s.jul, true)) }}>{Math.abs(s.wf - s.jul) < 5e4 ? "-" : fmtSignedM(s.wf - s.jul)}</td>
                  <td style={tdL}><Badge tone={tone(s.status)}>{s.status}</Badge></td>
                  <td style={{ ...tdL, color: "var(--text-muted)" }}>{s.updated_at ? fmtTs(s.updated_at) : ""}</td>
                  <td style={tdL}>
                    {!locked && <span style={{ display: "flex", gap: 4 }}>
                      {(s.status === "Draft" || s.status === "Returned") && <Btn small onClick={() => act({ action: "submit", dept: s.dept }, `${s.label} submitted`)}><Send size={11} /> Submit</Btn>}
                      {s.status === "Submitted" && <Btn small primary onClick={() => act({ action: "approve", dept: s.dept }, `${s.label} approved`)}><Check size={11} /> Approve</Btn>}
                      {(s.status === "Submitted" || s.status === "Approved") && <Btn small onClick={() => { setReturning(s.dept); setNote(""); }}><Undo2 size={11} /> Return</Btn>}
                    </span>}
                    {returning === s.dept && (
                      <span style={{ display: "flex", gap: 4, marginTop: 4 }}>
                        <input value={note} onChange={e => setNote(e.target.value)} placeholder="Reason" style={{ fontSize: 11, padding: 3, width: 140 }} />
                        <Btn small onClick={() => { act({ action: "return", dept: s.dept, note }, `${s.label} returned`); setReturning(null); }}>Send</Btn>
                      </span>
                    )}
                  </td>
                </tr>
              )),
            ])}</tbody>
          </table>
          <Note>Approved departments are read-only in OpEx and Headcount Studio. Return a department to reopen it for edits.</Note>
        </Card>
        <Card title="Activity log">
          <div className="custom-scroll" style={{ maxHeight: 560, overflow: "auto", display: "flex", flexDirection: "column", gap: 8 }}>
            {data.audit.map(a => (
              <div key={a.id} style={{ fontSize: 12, paddingBottom: 8, borderBottom: "1px solid var(--bg-secondary)" }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}><b>{a.module}: {a.action}</b><span style={{ color: "var(--text-muted)", fontSize: 11 }}>{fmtTs(a.ts)}</span></div>
                <div style={{ color: "var(--text-secondary)" }}>{a.detail}</div>
              </div>
            ))}
          </div>
        </Card>
      </div>
      <Card title="Versions">
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr><th style={thL}>Version</th><th style={thL}>Type</th><th style={thL}>Status</th><th style={th}>FY27 product revenue</th><th style={th}>FY27 costs</th><th style={thL}>Last updated</th></tr></thead>
          <tbody>{data.versions.map(v => (
            <tr key={v.id} className="table-row-hover"><td style={tdL}><b>{v.label}</b></td><td style={tdL}>{v.kind}</td><td style={tdL}><Badge tone={tone(v.status)}>{v.status}</Badge></td>
              <td style={td}>{v.fy27Revenue != null ? fmtB(v.fy27Revenue) : "-"}</td><td style={td}>{v.fy27Opex != null ? fmtB(v.fy27Opex) : "-"}</td><td style={{ ...tdL, color: "var(--text-muted)" }}>{fmtTs(v.updated_at)}</td></tr>
          ))}</tbody>
        </table>
        <Note>Locked versions are stored as rows in the planning tables, so BvA, reporting and downstream consumers read them directly with no export or sync step.</Note>
      </Card>
    </>
  );
}

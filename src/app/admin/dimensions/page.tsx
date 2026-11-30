"use client";
import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { PageHeader, Card, Loading, Btn, Badge, th, thL, td, tdL, Note } from "@/components/ui";
import { useApi, api, fmtNum, fmtTs } from "@/lib/client";
import { ENTITIES, DEPARTMENTS, COST_CENTERS, PRODUCTS, SEGMENTS, label } from "@/lib/dims";

type Meta = { versions: { id: string; label: string; kind: string; status: string }[]; counts: Record<string, number>; meta: Record<string, string>; sources: string };

export default function DimensionsPage() {
  const { data, reload } = useApi<Meta>("/api/meta?full=1");
  const [busy, setBusy] = useState(false);
  const reset = async () => {
    if (!confirm("Reset all demo data to the seeded state? Edits, commentary and scenarios will be lost.")) return;
    setBusy(true); try { await api("/api/admin/reset", {}); reload(); } finally { setBusy(false); }
  };
  return (
    <>
      <PageHeader title="Dimensions & Data" subtitle="Planning dimensions, versions and the local data store" badge="Admin" right={<Btn onClick={reset} disabled={busy}><RotateCcw size={12} /> Reset demo data</Btn>} />
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 14, alignItems: "start" }}>
        <Card title={`Cost center hierarchy (${COST_CENTERS.length} cost centers)`}>
          <div className="custom-scroll" style={{ maxHeight: 520, overflow: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr><th style={thL}>Leader group</th><th style={thL}>Department</th><th style={thL}>Function</th><th style={thL}>Cost centers</th></tr></thead>
              <tbody>{DEPARTMENTS.map(d => (
                <tr key={d.id}><td style={tdL}>{d.group}</td><td style={tdL}><b>{d.label}</b></td><td style={tdL}>{label.fn(d.fn)}</td>
                  <td style={{ ...tdL, whiteSpace: "normal" }}>{COST_CENTERS.filter(c => c.dept === d.id).map(c => `${c.id} ${c.label} (${c.entity})`).join("; ")}</td></tr>
              ))}</tbody>
            </table>
          </div>
          <Note>Leader groups are anonymous roll-ups. Row-level visibility follows this hierarchy via the view-scope selector.</Note>
        </Card>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <Card title="Entities, products and segments">
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <tbody>
                <tr><td style={tdL}><b>Entities</b></td><td style={{ ...tdL, whiteSpace: "normal" }}>{ENTITIES.map(e => `${e.id} ${e.label}`).join("; ")}</td></tr>
                <tr><td style={tdL}><b>Products</b></td><td style={{ ...tdL, whiteSpace: "normal" }}>{PRODUCTS.map(p => `${p.label} (${p.unit})`).join("; ")}</td></tr>
                <tr><td style={tdL}><b>Segments</b></td><td style={{ ...tdL, whiteSpace: "normal" }}>{SEGMENTS.map(s => s.label).join("; ")}</td></tr>
                <tr><td style={tdL}><b>Calendar</b></td><td style={tdL}>Fiscal year ends Jan 31; FY25-FY27 monthly</td></tr>
              </tbody>
            </table>
          </Card>
          <Card title="Versions">
            {!data ? <Loading /> : (
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead><tr><th style={thL}>ID</th><th style={thL}>Label</th><th style={thL}>Type</th><th style={thL}>Status</th></tr></thead>
                <tbody>{data.versions.map(v => <tr key={v.id}><td style={tdL}>{v.id}</td><td style={tdL}>{v.label}</td><td style={tdL}>{v.kind}</td><td style={tdL}><Badge>{v.status}</Badge></td></tr>)}</tbody>
              </table>
            )}
          </Card>
          <Card title="Local data store">
            {!data ? <Loading /> : (
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <tbody>
                  {Object.entries(data.counts).map(([k, v]) => <tr key={k}><td style={tdL}>{k}</td><td style={td}>{fmtNum(v)} rows</td></tr>)}
                  <tr><td style={tdL}>Seeded</td><td style={td}>{data.meta.seeded_at ? fmtTs(data.meta.seeded_at) : "-"}</td></tr>
                </tbody>
              </table>
            )}
            <Note>Embedded SQLite file at data/sdp.db. Run npm run seed to regenerate it and re-check the public tie-outs.</Note>
          </Card>
        </div>
      </div>
      <Card title="Data sources">
        {!data ? <Loading /> : <pre style={{ whiteSpace: "pre-wrap", fontSize: 11, lineHeight: 1.5, fontFamily: "ui-monospace, monospace" }}>{data.sources}</pre>}
      </Card>
    </>
  );
}

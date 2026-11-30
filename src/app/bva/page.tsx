"use client";
import { useEffect, useMemo, useState, Fragment } from "react";
import { ChevronRight, ChevronDown, Diamond, ThumbsUp, ThumbsDown, Check, X, Pencil, MessageSquare, Download, Save } from "lucide-react";
import { PageHeader, Card, Loading, ErrorNote, Select, Segmented, Btn, Badge, th, thL, td, tdL, Note, toneColor, varTone } from "@/components/ui";
import { useApi, useScope, useVersions, api, fmtM, fmtSignedM, fmtTs } from "@/lib/client";
import { VERSIONS, fyMonths, monthLabel, CLOSE_MONTH, CATEGORIES, DEPARTMENTS, scopeToParam } from "@/lib/dims";

type Dim = "fn" | "group" | "dept" | "cc" | "cat" | "entity";
type Node = { key: string; dim: Dim; label: string; depth: number; a: number; b: number; py: number; v: number; children: Node[]; commentary?: { status: string; text: string } };
type Table = { tree: Node[]; total: { a: number; b: number; py: number }; revenue: { product: string; label: string; a: number; b: number }[]; periodLabel: string; aLabel: string; bLabel: string };
type Driver = { label: string; v: number; share: number; direction: "same" | "offset"; evidence: string[]; nature: string };
type Explain = { node: string; nodeLabel: string; a: number; b: number; v: number; coverage: number; drivers: Driver[]; draft: string; method: string };
type Preset = { name: string; rows: Dim[]; cats: string[]; depts: string[] };

const DIM_LABEL: Record<Dim, string> = { fn: "Function", group: "Leader group", dept: "Department", cc: "Cost center", cat: "Spend category", entity: "Entity" };
const BUILT_IN: Preset[] = [
  { name: "Department finance", rows: ["dept", "cc", "cat"], cats: [], depts: [] },
  { name: "Corporate FP&A", rows: ["fn", "dept", "cc"], cats: [], depts: [] },
  { name: "Sales finance by entity", rows: ["dept", "entity", "cat"], cats: [], depts: ["FSL", "SEN", "CSM"] },
  { name: "Cloud & hosting", rows: ["cat", "cc"], cats: ["HST"], depts: [] },
  { name: "Headcount costs", rows: ["dept", "cat", "cc"], cats: ["SAL", "BEN", "SBC", "COM"], depts: [] },
];
const COMPARISONS = [
  { id: "avf", label: "Actual vs Jul Fcst", a: "ACT", b: "FC_JUL26", mode: "month" },
  { id: "avp", label: "Actual vs Plan", a: "ACT", b: "PLAN_FY27", mode: "ytd" },
  { id: "fvf", label: "Working vs Jul Fcst", a: "WF", b: "FC_JUL26", mode: "fy" },
  { id: "fvf2", label: "Jul vs Jun Fcst", a: "FC_JUL26", b: "FC_JUN26", mode: "fy" },
  { id: "custom", label: "Custom", a: "", b: "", mode: "" },
];

export default function BvaPage() {
  const { scope } = useScope();
  const sp = scopeToParam(scope);
  const existing = useVersions();
  const versionOpts = (existing ?? VERSIONS).map(v => ({ value: v.id, label: v.label }));
  const [cmpId, setCmpId] = useState("avf");
  const [a, setA] = useState("ACT"); const [b, setB] = useState("FC_JUL26");
  const [period, setPeriod] = useState(CLOSE_MONTH);
  const [mode, setMode] = useState<"month" | "qtd" | "ytd" | "fy">("month");
  const [preset, setPreset] = useState<Preset>(BUILT_IN[0]);
  const [saved, setSaved] = useState<Preset[]>([]);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [showPy, setShowPy] = useState(false);
  const [tab, setTab] = useState<"variance" | "je" | "pack">("variance");
  const [sel, setSel] = useState<Node | null>(null);
  const [exp, setExp] = useState<Explain | null>(null);
  const [text, setText] = useState(""); const [editing, setEditing] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { try { setSaved(JSON.parse(localStorage.getItem("sdp-bva-presets") || "[]")); } catch { /* ignore */ } }, []);

  const qs = `scope=${sp}&a=${a}&b=${b}&period=${period}&mode=${mode}&rows=${preset.rows.join(",")}&cats=${preset.cats.join(",")}&depts=${preset.depts.join(",")}`;
  const { data, error, reload } = useApi<Table>(`/api/bva?${qs}`, [qs]);
  const je = useApi<{ rows: { je_id: string; month: string; ccLabel: string; catLabel: string; vendor: string; memo: string; amount: number; source: string }[]; note: string }>(tab === "je" ? `/api/bva?${qs}&view=je&node=${encodeURIComponent(sel?.key ?? "")}` : null, [tab, qs, sel?.key]);
  const pack = useApi<{ rows: { node: string; label: string; final: string; draft: string; status: string; feedback: string | null; updated_at: string }[] }>(tab === "pack" ? `/api/bva?${qs}&view=pack` : null, [tab, qs]);

  const chooseCmp = (id: string) => { setCmpId(id); const c = COMPARISONS.find(x => x.id === id)!; if (c.a) { setA(c.a); setB(c.b); setMode(c.mode as typeof mode); } };
  const flat = useMemo(() => {
    const out: Node[] = []; const walk = (ns: Node[]) => { for (const n of ns) { out.push(n); if (open.has(n.key) || (n.depth === 0 && (data?.tree.length ?? 0) === 1)) walk(n.children); } };
    walk(data?.tree ?? []); return out;
  }, [data, open]);
  const explainNode = async (n: Node) => {
    setSel(n); setExp(null); setEditing(false); setFeedback(null); setMsg(null);
    try { const r = await api<Explain>("/api/bva", { action: "explain", scope: sp, a, b, period, mode, rows: preset.rows.join(","), cats: preset.cats.join(","), depts: preset.depts.join(","), node: n.key }); setExp(r); setText(n.commentary?.text || r.draft); }
    catch (e) { setMsg((e as Error).message); }
  };
  const saveComment = async (status: "accepted" | "edited" | "rejected") => {
    if (!sel || !exp) return;
    await api("/api/bva", { action: "commentary", scope: sp, a, b, period, mode, node: sel.key, draft: exp.draft, final: status === "rejected" ? "" : text, status, feedback });
    setMsg(status === "rejected" ? "Draft rejected" : "Commentary saved to the review pack"); setEditing(false); reload();
  };
  const exportPack = () => {
    const rows = pack.data?.rows ?? [];
    const md = `# Variance commentary - ${data?.aLabel} vs ${data?.bLabel}, ${data?.periodLabel}\n\n` + rows.map(r => `## ${r.label}\n\n${r.final || r.draft}\n`).join("\n");
    const url = URL.createObjectURL(new Blob([md], { type: "text/markdown" }));
    const el = document.createElement("a"); el.href = url; el.download = `variance-commentary-${period}-${mode}.md`; el.click(); URL.revokeObjectURL(url);
  };
  const saveView = () => {
    const name = prompt("Name this view"); if (!name) return;
    const next = [...saved.filter(p => p.name !== name), { ...preset, name }]; setSaved(next); localStorage.setItem("sdp-bva-presets", JSON.stringify(next)); setPreset({ ...preset, name });
  };
  if (error) return <ErrorNote error={error} />;
  const months = [...fyMonths(26), ...fyMonths(27)].filter(m => (a === "ACT" || b === "ACT") ? m <= CLOSE_MONTH : true);
  const pct = (n: { a: number; b: number }) => n.b ? `${((n.a - n.b) / Math.abs(n.b) * 100).toFixed(1)}%` : "-";

  return (
    <>
      <PageHeader title="Budget vs Actual" subtitle="Workday actuals beside the locked forecast. Explain a variance, accept or edit the draft, and it goes into the monthly review pack." badge={data?.periodLabel} />
      <Card>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          <Segmented value={cmpId} onChange={chooseCmp} options={COMPARISONS.map(c => ({ value: c.id, label: c.label }))} />
          {cmpId === "custom" && <>
            <Select label="A" value={a} onChange={setA} options={versionOpts} />
            <Select label="B" value={b} onChange={setB} options={versionOpts} />
          </>}
          <Select label="Period" value={period} onChange={setPeriod} options={months.slice().reverse().map(m => ({ value: m, label: monthLabel(m) }))} />
          <Segmented value={mode} onChange={setMode} options={[{ value: "month", label: "Month" }, { value: "qtd", label: "QTD" }, { value: "ytd", label: "YTD" }, { value: "fy", label: "Full year" }]} />
        </div>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center", marginTop: 12 }}>
          <Select label="View" value={preset.name} onChange={n => { const p = [...BUILT_IN, ...saved].find(x => x.name === n); if (p) { setPreset(p); setOpen(new Set()); } }} options={[...BUILT_IN, ...saved].map(p => ({ value: p.name, label: p.name }))} />
          {[0, 1, 2].map(i => (
            <Select key={i} label={i === 0 ? "Rows" : ">"} value={preset.rows[i] ?? ""} onChange={v => { const rows = [...preset.rows]; if (v) rows[i] = v as Dim; else rows.splice(i); setPreset({ ...preset, name: "Custom", rows: rows.filter(Boolean) }); setOpen(new Set()); }}
              options={[...(i > 0 ? [{ value: "", label: "(none)" }] : []), ...(Object.keys(DIM_LABEL) as Dim[]).filter(d => !preset.rows.slice(0, i).includes(d)).map(d => ({ value: d, label: DIM_LABEL[d] }))]} />
          ))}
          <Select label="Category" value={preset.cats.length === 1 ? preset.cats[0] : preset.cats.length ? "multi" : ""} onChange={v => setPreset({ ...preset, name: "Custom", cats: v === "multi" ? preset.cats : v ? [v] : [] })}
            options={[{ value: "", label: "All" }, ...(preset.cats.length > 1 ? [{ value: "multi", label: `${preset.cats.length} selected` }] : []), ...CATEGORIES.map(c => ({ value: c.id, label: c.label }))]} />
          <Select label="Department" value={preset.depts.length === 1 ? preset.depts[0] : preset.depts.length ? "multi" : ""} onChange={v => setPreset({ ...preset, name: "Custom", depts: v === "multi" ? preset.depts : v ? [v] : [] })}
            options={[{ value: "", label: "All" }, ...(preset.depts.length > 1 ? [{ value: "multi", label: `${preset.depts.length} selected` }] : []), ...DEPARTMENTS.map(d => ({ value: d.id, label: d.label }))]} />
          <label style={{ fontSize: 12, display: "flex", gap: 4, alignItems: "center", color: "var(--text-muted)" }}><input type="checkbox" checked={showPy} onChange={e => setShowPy(e.target.checked)} /> Prior year</label>
          <Btn small onClick={saveView}><Save size={12} /> Save view</Btn>
        </div>
      </Card>

      <Segmented value={tab} onChange={setTab} options={[{ value: "variance", label: "Variance" }, { value: "je", label: `Journal entries${sel ? `: ${sel.label}` : ""}` }, { value: "pack", label: "Review pack" }]} />

      {tab === "variance" && (!data ? <Loading /> : (
        <div style={{ display: "grid", gridTemplateColumns: sel ? "minmax(0, 3fr) minmax(0, 2fr)" : "minmax(0, 1fr)", gap: 14, alignItems: "start" }}>
          <Card pad={false}>
            <div className="custom-scroll" style={{ overflow: "auto", maxHeight: "calc(100vh - 340px)" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead><tr><th style={{ ...thL, minWidth: 240, left: 0, zIndex: 2 }}>Operating expenses ($M)</th><th style={th}>{data.aLabel}</th><th style={th}>{data.bLabel}</th><th style={th}>Variance</th><th style={th}>%</th>{showPy && <th style={th}>Prior year</th>}<th style={thL}>Commentary</th><th style={th} /></tr></thead>
                <tbody>
                  <tr style={{ fontWeight: 700, background: "var(--bg-secondary)" }}><td style={{ ...tdL, position: "sticky", left: 0, background: "var(--bg-secondary)" }}>Total</td><td style={td}>{fmtM(data.total.a)}</td><td style={td}>{fmtM(data.total.b)}</td><td style={{ ...td, color: toneColor(varTone(data.total.a - data.total.b, true)) }}>{fmtSignedM(data.total.a - data.total.b)}</td><td style={td}>{pct(data.total)}</td>{showPy && <td style={td}>{fmtM(data.total.py)}</td>}<td style={tdL} /><td style={td} /></tr>
                  {flat.map(n => (
                    <tr key={n.key} className="table-row-hover" style={{ background: sel?.key === n.key ? "var(--bg-hover)" : undefined }}>
                      <td style={{ ...tdL, paddingLeft: 10 + n.depth * 18, position: "sticky", left: 0, zIndex: 1, background: sel?.key === n.key ? "var(--bg-hover)" : "var(--bg-card)" }}>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 4, cursor: n.children.length ? "pointer" : "default", fontWeight: n.depth === 0 ? 600 : 400 }}
                          onClick={() => n.children.length && setOpen(s => { const x = new Set(s); x.has(n.key) ? x.delete(n.key) : x.add(n.key); return x; })}>
                          {n.children.length ? (open.has(n.key) ? <ChevronDown size={13} /> : <ChevronRight size={13} />) : <span style={{ width: 13 }} />}{n.label}
                        </span>
                      </td>
                      <td style={td}>{fmtM(n.a)}</td><td style={td}>{fmtM(n.b)}</td>
                      <td style={{ ...td, fontWeight: 600, color: toneColor(varTone(n.v, true)) }}>{Math.abs(n.v) < 5e4 ? "-" : fmtSignedM(n.v)}</td><td style={{ ...td, color: "var(--text-muted)" }}>{pct(n)}</td>
                      {showPy && <td style={td}>{fmtM(n.py)}</td>}
                      <td style={{ ...tdL, maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis", color: "var(--text-secondary)" }} title={n.commentary?.text}>{n.commentary ? <span style={{ display: "inline-flex", gap: 4, alignItems: "center" }}><MessageSquare size={12} color="var(--accent)" />{n.commentary.text.split("\n")[0]}</span> : ""}</td>
                      <td style={td}><button title="Explain this variance" onClick={() => explainNode(n)} className="btn-ghost" style={{ padding: "2px 6px", borderColor: sel?.key === n.key ? "var(--accent)" : undefined }}><Diamond size={13} color="var(--accent)" /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 8 }}>
                <thead><tr><th style={{ ...thL, minWidth: 240, left: 0, zIndex: 2 }}>Product revenue ($M)</th><th style={th}>{data.aLabel}</th><th style={th}>{data.bLabel}</th><th style={th}>Variance</th><th style={th}>%</th><th style={th} colSpan={showPy ? 3 : 2} /></tr></thead>
                <tbody>{data.revenue.map(r => <tr key={r.product}><td style={{ ...tdL, position: "sticky", left: 0, background: "var(--bg-card)" }}>{r.label}</td><td style={td}>{fmtM(r.a)}</td><td style={td}>{fmtM(r.b)}</td><td style={{ ...td, fontWeight: 600, color: toneColor(varTone(r.a - r.b, false)) }}>{fmtSignedM(r.a - r.b)}</td><td style={{ ...td, color: "var(--text-muted)" }}>{pct(r)}</td><td colSpan={showPy ? 3 : 2} /></tr>)}</tbody>
              </table>
            </div>
          </Card>
          {sel && (
            <Card title={<span style={{ display: "flex", gap: 6, alignItems: "center" }}><Diamond size={14} color="var(--accent)" /> {sel.label}</span>} right={<button className="btn-ghost" style={{ padding: "2px 6px" }} onClick={() => setSel(null)}><X size={13} /></button>}>
              {!exp ? <Loading text="Analyzing drivers" /> : (
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  <div style={{ display: "flex", gap: 16, fontSize: 12 }}>
                    <span>Variance <b style={{ color: toneColor(varTone(exp.v, true)) }}>{fmtSignedM(exp.v)}</b></span>
                    <span>Explained <b>{Math.round(Math.abs(exp.coverage) * 100)}%</b> by {exp.drivers.filter(d => d.direction === "same").length} driver(s)</span>
                  </div>
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead><tr><th style={thL}>Driver</th><th style={th}>Variance</th><th style={thL}>Nature</th></tr></thead>
                    <tbody>{exp.drivers.map((d, i) => (
                      <Fragment key={i}>
                        <tr><td style={{ ...tdL, whiteSpace: "normal" }}>{d.direction === "offset" && <Badge>Offset</Badge>} {d.label}</td><td style={{ ...td, color: toneColor(varTone(d.v, true)), fontWeight: 600 }}>{fmtSignedM(d.v)}</td><td style={tdL}><Badge tone={d.nature === "timing" ? "info" : d.nature === "unexplained" ? "warn" : "neutral"}>{d.nature}</Badge></td></tr>
                        {d.evidence.map((e, j) => <tr key={j}><td colSpan={3} style={{ ...tdL, whiteSpace: "normal", fontSize: 11, color: "var(--text-muted)", paddingLeft: 20, borderBottom: "none" }}>{e}</td></tr>)}
                      </Fragment>
                    ))}</tbody>
                  </table>
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                      <span style={{ fontSize: 11, fontWeight: 600, color: "var(--text-muted)" }}>{sel.commentary ? "SAVED COMMENTARY" : "DRAFT COMMENTARY"}</span>
                      <span style={{ display: "flex", gap: 4 }}>
                        <button className="btn-ghost" style={{ padding: "2px 6px", background: feedback === "up" ? "var(--bg-hover)" : undefined }} onClick={() => setFeedback(f => f === "up" ? null : "up")} title="Helpful"><ThumbsUp size={12} /></button>
                        <button className="btn-ghost" style={{ padding: "2px 6px", background: feedback === "down" ? "var(--bg-hover)" : undefined }} onClick={() => setFeedback(f => f === "down" ? null : "down")} title="Not helpful"><ThumbsDown size={12} /></button>
                      </span>
                    </div>
                    {editing ? <textarea value={text} onChange={e => setText(e.target.value)} rows={8} style={{ width: "100%", fontSize: 12, padding: 8, borderRadius: 6, border: "1px solid var(--accent)", fontFamily: "inherit" }} />
                      : <div style={{ whiteSpace: "pre-wrap", fontSize: 12, lineHeight: 1.55, padding: 10, borderRadius: 6, background: "var(--bg-secondary)" }}>{text}</div>}
                  </div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <Btn primary onClick={() => saveComment(editing || text !== exp.draft ? "edited" : "accepted")}><Check size={12} /> {editing || text !== exp.draft ? "Save edited" : "Accept"}</Btn>
                    {!editing && <Btn onClick={() => setEditing(true)}><Pencil size={12} /> Edit</Btn>}
                    <Btn onClick={() => saveComment("rejected")}><X size={12} /> Reject</Btn>
                    {text !== exp.draft && <Btn onClick={() => setText(exp.draft)}>Restore draft</Btn>}
                    <Btn onClick={() => setTab("je")}>Journal entries</Btn>
                  </div>
                  {msg && <div style={{ fontSize: 12 }}>{msg}</div>}
                  <Note>{exp.method}</Note>
                </div>
              )}
            </Card>
          )}
        </div>
      ))}

      {tab === "je" && (
        <Card title={`Journal entries${sel ? ` - ${sel.label}` : " - all in view"} (${data?.periodLabel ?? ""})`}>
          {!je.data ? <Loading /> : je.data.rows.length === 0 ? <div style={{ fontSize: 13, color: "var(--text-muted)" }}>{je.data.note || "No entries"}</div> : (
            <div className="custom-scroll" style={{ maxHeight: 520, overflow: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead><tr><th style={thL}>JE</th><th style={thL}>Month</th><th style={thL}>Cost center</th><th style={thL}>Category</th><th style={thL}>Vendor</th><th style={thL}>Memo</th><th style={th}>Amount</th><th style={thL}>Source</th></tr></thead>
                <tbody>{je.data.rows.map(r => <tr key={r.je_id} className="table-row-hover"><td style={tdL}>{r.je_id}</td><td style={tdL}>{monthLabel(r.month)}</td><td style={tdL}>{r.ccLabel}</td><td style={tdL}>{r.catLabel}</td><td style={tdL}>{r.vendor}</td><td style={{ ...tdL, whiteSpace: "normal" }}>{r.memo}</td><td style={td}>{fmtM(r.amount, 2)}</td><td style={tdL}>{r.source}</td></tr>)}</tbody>
              </table>
            </div>
          )}
          <Note>Select a row with the diamond icon to filter entries to that line. Journal detail is loaded for May-Jul 2026.</Note>
        </Card>
      )}

      {tab === "pack" && (
        <Card title={`Review pack - ${data?.aLabel} vs ${data?.bLabel}, ${data?.periodLabel}`} right={<Btn onClick={exportPack} disabled={!pack.data?.rows.length}><Download size={12} /> Export markdown</Btn>}>
          {!pack.data ? <Loading /> : pack.data.rows.length === 0 ? <div style={{ fontSize: 13, color: "var(--text-muted)" }}>No commentary yet for this comparison and period. Use the diamond icon on a variance row to draft one.</div> : (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {pack.data.rows.map(r => (
                <div key={r.node} style={{ padding: 12, borderRadius: 8, background: "var(--bg-secondary)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 600 }}><span>{r.label}</span><span style={{ display: "flex", gap: 6 }}><Badge tone={r.status === "edited" ? "info" : "good"}>{r.status}</Badge>{r.feedback && <Badge>{r.feedback === "up" ? "Helpful" : "Not helpful"}</Badge>}<span style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 400 }}>{fmtTs(r.updated_at)}</span></span></div>
                  <div style={{ whiteSpace: "pre-wrap", fontSize: 12, marginTop: 6 }}>{r.final || r.draft}</div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </>
  );
}

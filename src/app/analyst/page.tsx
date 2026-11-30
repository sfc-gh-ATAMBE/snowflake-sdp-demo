"use client";
import { useState } from "react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { Brain, Send, Code } from "lucide-react";
import { PageHeader, Card, Btn, th, thL, td, tdL, Note, Loading } from "@/components/ui";
import { useApi, api, fmtM, fmtNum } from "@/lib/client";

type Col = { key: string; label: string; fmt?: "money" | "pct" | "int" | "text" };
type Answer = { matched: boolean; question?: string; answer: string; sql?: string; rows?: Record<string, unknown>[]; columns?: Col[]; chart?: { x: string; y: string }; suggestions?: string[] };

const fmtCell = (v: unknown, f?: Col["fmt"]) => typeof v !== "number" ? String(v ?? "") : f === "money" ? fmtM(v) : f === "pct" ? `${(v * 100).toFixed(1)}%` : f === "int" ? fmtNum(v) : fmtNum(v, 2);

export default function AnalystPage() {
  const { data: sug } = useApi<{ suggestions: string[] }>("/api/analyst");
  const [q, setQ] = useState("");
  const [thread, setThread] = useState<{ q: string; a: Answer | null }[]>([]);
  const [showSql, setShowSql] = useState<Set<number>>(new Set());
  const ask = async (question: string) => {
    if (!question.trim()) return;
    setQ(""); const i = thread.length;
    setThread(t => [...t, { q: question, a: null }]);
    try { const a = await api<Answer>("/api/analyst", { question }); setThread(t => t.map((x, j) => j === i ? { ...x, a } : x)); }
    catch (e) { setThread(t => t.map((x, j) => j === i ? { ...x, a: { matched: false, answer: (e as Error).message } } : x)); }
  };
  return (
    <>
      <PageHeader title="Ask Cortex Analyst" subtitle="Ask questions about the plan in plain language. Answers include the SQL that produced them." badge="Local demo mode" />
      <Card>
        <div style={{ display: "flex", gap: 8 }}>
          <input value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === "Enter" && ask(q)} placeholder="e.g. What were the biggest opex variances vs forecast in July?" style={{ flex: 1, fontSize: 13, padding: "9px 12px", borderRadius: 8, border: "1px solid var(--bg-card-border)" }} />
          <Btn primary onClick={() => ask(q)} disabled={!q.trim()}><Send size={13} /> Ask</Btn>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
          {(sug?.suggestions ?? []).map(s => <button key={s} className="chat-suggestion-chip" onClick={() => ask(s)} style={{ fontSize: 11, padding: "4px 10px", borderRadius: 999, border: "1px solid var(--bg-card-border)", background: "var(--bg-secondary)", cursor: "pointer" }}>{s}</button>)}
        </div>
        <Note>Local demo mode: questions are matched to a library of governed queries that run live against the demo tables. Connected to a Snowflake account, this page calls Cortex Analyst over a semantic view of the same tables.</Note>
      </Card>
      {thread.map((t, i) => (
        <Card key={i} title={<span style={{ display: "flex", gap: 8, alignItems: "center" }}><Brain size={15} color="var(--accent)" /> {t.q}</span>}>
          {!t.a ? <Loading text="Running query" /> : (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ fontSize: 14, lineHeight: 1.5 }}>{t.a.answer}</div>
              {t.a.suggestions && <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{t.a.suggestions.map(s => <button key={s} onClick={() => ask(s)} style={{ fontSize: 11, padding: "4px 10px", borderRadius: 999, border: "1px solid var(--bg-card-border)", background: "var(--bg-secondary)", cursor: "pointer" }}>{s}</button>)}</div>}
              {t.a.matched && t.a.question !== t.q && <div style={{ fontSize: 11, color: "var(--text-muted)" }}>Interpreted as: {t.a.question}</div>}
              {t.a.chart && t.a.rows && (
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={t.a.rows}><CartesianGrid strokeDasharray="3 3" stroke="#eef0f3" /><XAxis dataKey={t.a.chart.x} tick={{ fontSize: 10 }} /><YAxis tick={{ fontSize: 10 }} tickFormatter={v => t.a!.columns!.find(c => c.key === t.a!.chart!.y)?.fmt === "money" ? `${Math.round(Number(v) / 1e6)}M` : t.a!.columns!.find(c => c.key === t.a!.chart!.y)?.fmt === "pct" ? `${(Number(v) * 100).toFixed(0)}%` : String(v)} /><Tooltip formatter={(v: number) => fmtCell(v, t.a!.columns!.find(c => c.key === t.a!.chart!.y)?.fmt)} /><Bar dataKey={t.a.chart.y} fill="#1E5FA0" radius={[3, 3, 0, 0]} /></BarChart>
                </ResponsiveContainer>
              )}
              {t.a.rows && t.a.columns && (
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead><tr>{t.a.columns.map(c => <th key={c.key} style={c.fmt && c.fmt !== "text" ? th : thL}>{c.label}</th>)}</tr></thead>
                  <tbody>{t.a.rows.map((r, j) => <tr key={j}>{t.a!.columns!.map(c => <td key={c.key} style={c.fmt && c.fmt !== "text" ? td : tdL}>{fmtCell(r[c.key], c.fmt)}</td>)}</tr>)}</tbody>
                </table>
              )}
              {t.a.sql && <div>
                <Btn small onClick={() => setShowSql(s => { const n = new Set(s); n.has(i) ? n.delete(i) : n.add(i); return n; })}><Code size={12} /> {showSql.has(i) ? "Hide" : "Show"} SQL</Btn>
                {showSql.has(i) && <pre style={{ marginTop: 8, fontSize: 11, padding: 10, borderRadius: 6, background: "#0F172A", color: "#E2E8F0", overflow: "auto", whiteSpace: "pre-wrap" }}>{t.a.sql}</pre>}
              </div>}
            </div>
          )}
        </Card>
      ))}
    </>
  );
}

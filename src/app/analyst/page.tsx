"use client";
import { useState, useRef } from "react";
import { Sparkles, Send, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { apiFetch, IS_PAGES } from "@/lib/api-fetch";
import { ANALYST_SUGGESTIONS, ANALYST_FALLBACK, matchAnalystAnswer } from "@/lib/page-content";

interface Highlight { label: string; value: string; delta?: string; direction?: "up" | "down" | "neutral" }
interface TableData { headers: string[]; rows: string[][] }
interface ChartPoint { label: string; value: number }
interface AnalystMessage {
  role: "user" | "agent";
  content: string;
  narrative?: string;
  highlights?: Highlight[];
  table?: TableData | null;
  chartType?: "bar" | "line" | null;
  chartData?: ChartPoint[] | null;
  sql?: string;
  followUps?: string[];
}

// Grounded Q&A shared with /api/analyst (static GitHub Pages build answers from here)
function matchMockAnswer(question: string): AnalystMessage {
  const a = matchAnalystAnswer(question) || ANALYST_FALLBACK;
  return { role: "agent", content: "", ...a };
}

export default function AnalystPage() {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<AnalystMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const sendMessage = async (text?: string) => {
    const msg = (text || input).trim();
    if (!msg || loading) return;
    setInput("");
    setMessages(prev => [...prev, { role: "user", content: msg }]);
    setLoading(true);
    try {
      if (IS_PAGES) {
        await new Promise(r => setTimeout(r, 800)); // simulate thinking
        setMessages(prev => [...prev, matchMockAnswer(msg)]);
        setLoading(false);
        setTimeout(() => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" }), 100);
        return;
      }
      const data = await apiFetch<any>("/api/analyst", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: msg }) });
      if (data?.narrative || data?.answer || data?.table) {
        setMessages(prev => [...prev, {
          role: "agent",
          content: data.narrative || data.answer || "No results.",
          narrative: data.narrative,
          highlights: data.highlights,
          table: data.table,
          chartType: data.chartType,
          chartData: data.chartData,
          sql: data.sql,
          followUps: data.followUps,
        }]);
      } else {
        setMessages(prev => [...prev, { role: "agent", content: `Error: ${data?.message || "Unknown error"}` }]);
      }
    } catch (err: any) {
      setMessages(prev => [...prev, { role: "agent", content: `Connection error: ${err.message}` }]);
    }
    setLoading(false);
    setTimeout(() => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" }), 100);
  };

  const suggestions = ANALYST_SUGGESTIONS;

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "calc(100vh - 60px)", overflow: "hidden" }}>
      <div style={{ flexShrink: 0 }}>
        <PageHeader title="Ask Cortex Analyst" subtitle="Talk to my data — Cortex Agent and Cortex Analyst on the {{COMPANY_SHORT}} finance semantic view (P&L, budget vs actual, forecast)" badge="AI-Powered" sticky />
      </div>

      {/* Chat area */}
      <div ref={scrollRef} style={{ flex: 1, overflow: "auto", padding: "0 0 16px 0" }}>
        {messages.length === 0 && (
          <>
            <div style={{ padding: "16px 20px", background: "var(--bg-card)", border: "1px solid var(--bg-card-border)", borderRadius: 8, marginBottom: 16 }}>
              <h3 style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)", marginBottom: 8 }}>What you can ask</h3>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 8 }}>
                {suggestions.map((q, i) => (
                  <div key={i} onClick={() => sendMessage(q)} style={{ padding: "8px 12px", background: "var(--bg-secondary)", borderRadius: 6, fontSize: 11, color: "var(--text-secondary)", lineHeight: 1.4, cursor: "pointer", border: "1px solid transparent", transition: "border-color 0.15s" }}
                    onMouseOver={e => (e.currentTarget.style.borderColor = "var(--accent)")}
                    onMouseOut={e => (e.currentTarget.style.borderColor = "transparent")}>
                    {q}
                  </div>
                ))}
              </div>
            </div>
            <div style={{ padding: "14px 20px", background: "var(--bg-card)", border: "1px solid var(--bg-card-border)", borderRadius: 8 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                <Sparkles size={12} style={{ color: "var(--accent)" }} />
                <span style={{ fontSize: 12, fontWeight: 600, color: "var(--text-primary)" }}>Semantic Model Coverage</span>
              </div>
              <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
                {["Revenue (6)", "COGS (4)", "OpEx (5)", "Headcount (3)", "CapEx (3)", "Targets (2)"].map(d => (
                  <div key={d} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ width: 6, height: 6, borderRadius: 3, background: "var(--success)" }} />
                    <span style={{ fontSize: 11, color: "var(--text-secondary)" }}>{d}</span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {messages.map((m, i) => (
          <div key={i} style={{ margin: "8px 0" }}>
            {m.role === "user" ? (
              <div style={{ padding: "10px 16px", borderRadius: 8, background: "rgba(41,181,232,0.08)", border: "1px solid rgba(41,181,232,0.2)", maxWidth: "80%", marginLeft: "auto" }}>
                <div style={{ fontSize: 9, fontWeight: 700, color: "var(--accent)", marginBottom: 2 }}>YOU</div>
                <div style={{ fontSize: 12, color: "var(--text-primary)" }}>{m.content}</div>
              </div>
            ) : (
              <div style={{ padding: "16px 20px", borderRadius: 10, background: "var(--bg-card)", border: "1px solid var(--bg-card-border)" }}>
                {/* Narrative */}
                <div style={{ fontSize: 13, color: "var(--text-primary)", lineHeight: 1.6, marginBottom: m.highlights?.length ? 12 : 0 }}>
                  {(m.narrative || m.content || "").replace(/\*\*/g, "")}
                </div>

                {/* Highlight KPI cards */}
                {m.highlights && m.highlights.length > 0 && (
                  <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
                    {m.highlights.map((h, hi) => (
                      <div key={hi} style={{ flex: "1 1 140px", padding: "10px 14px", background: "var(--bg-secondary)", borderRadius: 8, border: "1px solid var(--bg-card-border)" }}>
                        <div style={{ fontSize: 9, fontWeight: 700, color: "var(--text-muted)", letterSpacing: "0.5px", marginBottom: 4 }}>{h.label}</div>
                        <div style={{ fontSize: 18, fontWeight: 800, color: "var(--text-primary)" }}>{h.value}</div>
                        {h.delta && (
                          <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 2 }}>
                            {h.direction === "up" ? <TrendingUp size={11} style={{ color: "var(--success)" }} /> : h.direction === "down" ? <TrendingDown size={11} style={{ color: "var(--danger)" }} /> : <Minus size={11} style={{ color: "var(--text-muted)" }} />}
                            <span style={{ fontSize: 11, fontWeight: 600, color: h.direction === "up" ? "var(--success)" : h.direction === "down" ? "var(--danger)" : "var(--text-muted)" }}>{h.delta}</span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Chart */}
                {m.chartType && m.chartData && m.chartData.length > 0 && (
                  <div style={{ marginBottom: 14, padding: "12px 16px", background: "var(--bg-secondary)", borderRadius: 8, border: "1px solid var(--bg-card-border)" }}>
                    <div style={{ display: "flex", alignItems: "flex-end", gap: 4, height: 120 }}>
                      {(() => {
                        const normalized = m.chartData!.map((d: any) => {
                          const val = typeof d.value === "number" ? d.value : (typeof d.amount === "number" ? d.amount : (typeof d.total === "number" ? d.total : Number(Object.values(d).find(v => typeof v === "number")) || 0));
                          const lbl = d.label || d.name || d.category || d.period || d.month || String(Object.values(d).find(v => typeof v === "string") || "");
                          return { label: lbl, value: val };
                        });
                        const maxVal = Math.max(...normalized.map(d => Math.abs(d.value)), 1);
                        return normalized.map((d, ci) => (
                          <div key={ci} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                            <span style={{ fontSize: 8, fontWeight: 700, color: "var(--text-muted)" }}>{Math.abs(d.value) >= 1000 ? `${(d.value / 1000).toFixed(1)}B` : `${d.value.toFixed(1)}M`}</span>
                            <div style={{ width: "100%", maxWidth: 40, height: `${(Math.abs(d.value) / maxVal) * 90}px`, background: `hsl(${200 + ci * 15}, 70%, ${50 + ci * 3}%)`, borderRadius: "4px 4px 0 0", transition: "height 0.3s" }} />
                            <span style={{ fontSize: 8, color: "var(--text-muted)", textAlign: "center", lineHeight: 1.1, maxWidth: 60, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{String(d.label).split(" ")[0]}</span>
                          </div>
                        ));
                      })()}
                    </div>
                  </div>
                )}

                {/* Table */}
                {m.table && m.table.headers && (
                  <div style={{ marginBottom: 14, overflow: "auto", borderRadius: 8, border: "1px solid var(--bg-card-border)" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
                      <thead>
                        <tr style={{ background: "var(--bg-secondary)" }}>
                          {m.table.headers.map((h, hi) => (
                            <th key={hi} style={{ padding: "8px 12px", textAlign: hi === 0 ? "left" : "right", fontWeight: 700, color: "var(--text-primary)", borderBottom: "2px solid var(--bg-card-border)" }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {m.table.rows.map((row, ri) => (
                          <tr key={ri} style={{ background: ri % 2 === 0 ? "transparent" : "var(--bg-secondary)" }}>
                            {row.map((cell, ci) => (
                              <td key={ci} style={{ padding: "7px 12px", textAlign: ci === 0 ? "left" : "right", color: "var(--text-primary)", borderBottom: "1px solid var(--bg-card-border)", fontWeight: ci === 0 ? 600 : 400 }}>{cell}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* SQL toggle */}
                {m.sql && (
                  <details style={{ marginBottom: 10 }}>
                    <summary style={{ fontSize: 10, color: "var(--text-muted)", cursor: "pointer" }}>Show SQL</summary>
                    <pre style={{ fontSize: 10, color: "var(--accent)", background: "var(--bg-secondary)", padding: 8, borderRadius: 4, marginTop: 4, overflow: "auto", maxHeight: 150 }}>{m.sql}</pre>
                  </details>
                )}

                {/* Follow-up suggestions */}
                {m.followUps && m.followUps.length > 0 && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, paddingTop: 8, borderTop: "1px solid var(--bg-card-border)" }}>
                    {m.followUps.map((fq, fi) => (
                      <button key={fi} onClick={() => sendMessage(fq)} style={{ padding: "5px 10px", fontSize: 10, color: "var(--accent)", background: "rgba(41,181,232,0.06)", border: "1px solid rgba(41,181,232,0.25)", borderRadius: 14, cursor: "pointer", transition: "background 0.15s" }}
                        onMouseOver={e => (e.currentTarget.style.background = "rgba(41,181,232,0.12)")}
                        onMouseOut={e => (e.currentTarget.style.background = "rgba(41,181,232,0.06)")}>
                        {fq}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div style={{ padding: "14px 20px", margin: "8px 0", fontSize: 12, color: "var(--text-muted)", background: "var(--bg-card)", border: "1px solid var(--bg-card-border)", borderRadius: 10 }}>
            <Sparkles size={12} style={{ display: "inline", marginRight: 6, color: "var(--accent)" }} /> Analyzing your question...
          </div>
        )}
      </div>

      {/* Input bar */}
      <div style={{ flexShrink: 0, display: "flex", alignItems: "center", gap: 8, padding: "12px 0", borderTop: "1px solid var(--bg-card-border)" }}>
        <input
          type="text"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
          placeholder="Ask a question about {{COMPANY_SHORT}} data..."
          style={{ flex: 1, padding: "10px 14px", background: "var(--bg-card)", border: "1px solid var(--bg-card-border)", borderRadius: 8, color: "var(--text-primary)", fontSize: 12, outline: "none" }}
        />
        <button
          onClick={() => sendMessage()}
          disabled={loading || !input.trim()}
          style={{ width: 36, height: 36, borderRadius: 8, background: input.trim() ? "var(--accent)" : "var(--bg-hover)", color: input.trim() ? "#fff" : "var(--text-muted)", border: "none", display: "flex", alignItems: "center", justifyContent: "center", cursor: input.trim() ? "pointer" : "default" }}
        >
          <Send size={14} />
        </button>
      </div>
    </div>
  );
}

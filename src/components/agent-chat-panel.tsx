"use client";
import { useState, useRef, useEffect } from "react";
import { usePathname } from "next/navigation";
import { MessageSquare, Send, X, Sparkles, TrendingUp, BarChart2, BookmarkPlus, Maximize2, Minimize2 } from "lucide-react";
import { saveChartToLibrary } from "@/lib/card-registry";
import { apiFetch, IS_PAGES } from "@/lib/api-fetch";
import { CONFIG } from "@/lib/industry-config-data";

function renderMarkdown(text: string): React.ReactNode {
  const lines = text.split("\n");
  const elements: React.ReactNode[] = [];
  let tableRows: string[][] = [];
  let tableHeader: string[] = [];
  let inTable = false;

  const flushTable = () => {
    if (tableHeader.length === 0 && tableRows.length === 0) return;
    elements.push(
      <table key={`tbl-${elements.length}`} style={{ width: "100%", borderCollapse: "collapse", margin: "8px 0", fontSize: 11 }}>
        {tableHeader.length > 0 && (
          <thead>
            <tr>{tableHeader.map((h, i) => <th key={i} style={{ textAlign: "left", padding: "4px 8px", borderBottom: "2px solid var(--bg-card-border)", fontWeight: 700, color: "var(--text-primary)", fontSize: 10, textTransform: "uppercase", letterSpacing: "0.3px" }}>{inlineFormat(h)}</th>)}</tr>
          </thead>
        )}
        <tbody>
          {tableRows.map((row, ri) => (
            <tr key={ri}>
              {row.map((cell, ci) => <td key={ci} style={{ padding: "3px 8px", borderBottom: "1px solid var(--bg-card-border)", color: "var(--text-secondary)", fontFeatureSettings: '"tnum"' }}>{inlineFormat(cell)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    );
    tableHeader = [];
    tableRows = [];
    inTable = false;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    // Table row
    if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
      const cells = trimmed.split("|").slice(1, -1).map(c => c.trim());
      if (cells.every(c => /^[-:]+$/.test(c))) { inTable = true; continue; } // separator
      if (!inTable && tableHeader.length === 0) { tableHeader = cells; inTable = true; }
      else { tableRows.push(cells); }
      continue;
    }

    if (inTable) flushTable();

    // Empty line
    if (!trimmed) { elements.push(<div key={`br-${i}`} style={{ height: 6 }} />); continue; }

    // Bullet
    const bulletMatch = trimmed.match(/^[-•*]\s+(.*)/);
    if (bulletMatch) {
      elements.push(<div key={`li-${i}`} style={{ display: "flex", gap: 6, paddingLeft: 4, marginBottom: 2 }}><span style={{ color: "var(--accent)", fontWeight: 700 }}>•</span><span>{inlineFormat(bulletMatch[1])}</span></div>);
      continue;
    }

    // Numbered list
    const numMatch = trimmed.match(/^(\d+)\.\s+(.*)/);
    if (numMatch) {
      elements.push(<div key={`ol-${i}`} style={{ display: "flex", gap: 6, paddingLeft: 4, marginBottom: 2 }}><span style={{ color: "var(--accent)", fontWeight: 700, minWidth: 16 }}>{numMatch[1]}.</span><span>{inlineFormat(numMatch[2])}</span></div>);
      continue;
    }

    // Regular paragraph
    elements.push(<div key={`p-${i}`}>{inlineFormat(trimmed)}</div>);
  }

  if (inTable) flushTable();
  return <>{elements}</>;
}

function inlineFormat(text: string): React.ReactNode {
  const parts: React.ReactNode[] = [];
  let remaining = text;
  let key = 0;
  while (remaining.length > 0) {
    const boldMatch = remaining.match(/\*\*(.+?)\*\*/);
    const italicMatch = remaining.match(/\*(.+?)\*/);
    const codeMatch = remaining.match(/`(.+?)`/);
    const matches = [boldMatch, italicMatch, codeMatch].filter(Boolean).sort((a, b) => (a!.index || 0) - (b!.index || 0));
    if (matches.length === 0) { parts.push(remaining); break; }
    const m = matches[0]!;
    const idx = m.index || 0;
    if (idx > 0) parts.push(remaining.slice(0, idx));
    if (m === boldMatch) parts.push(<strong key={key++} style={{ fontWeight: 700, color: "var(--text-primary)" }}>{m[1]}</strong>);
    else if (m === codeMatch) parts.push(<code key={key++} style={{ background: "var(--bg-hover)", padding: "1px 4px", borderRadius: 3, fontSize: "0.9em" }}>{m[1]}</code>);
    else parts.push(<em key={key++}>{m[1]}</em>);
    remaining = remaining.slice(idx + m[0].length);
  }
  return parts.length === 1 ? parts[0] : <>{parts}</>;
}

interface ChartData {
  chartType: "bar" | "line" | "pie" | "horizontal-bar";
  label: string;
  data: Record<string, unknown>[];
  xKey: string;
  yKey: string;
}

interface ChatMessage {
  role: "user" | "agent";
  content: string;
  proposals?: boolean;
  highlights?: { label: string; value: string; delta?: string }[];
  chart?: ChartData;
  chartSaved?: boolean;
}

interface PageContext {
  agentName: string;
  greeting: string;
  placeholder: string;
  suggestions: string[];
  followUps: Record<string, string[]>;
}

const PAGE_CONTEXT: Record<string, PageContext> = {
  "/": {
    agentName: CONFIG.agents.commandCenter.name,
    greeting: CONFIG.agents.commandCenter.greeting,
    placeholder: "Ask about group KPIs...",
    suggestions: CONFIG.agents.commandCenter.capabilities.map(c => c.replace(/\?+$/, "") + "?"),
    followUps: {},
  },
  "/revenue": {
    agentName: CONFIG.agents.revenue.name,
    greeting: CONFIG.agents.revenue.greeting,
    placeholder: "Ask about revenue, pricing...",
    suggestions: CONFIG.agents.revenue.capabilities.map(c => c.replace(/\?+$/, "") + "?"),
    followUps: {},
  },
  "/scenarios": {
    agentName: CONFIG.agents.scenario.name,
    greeting: CONFIG.agents.scenario.greeting,
    placeholder: "Describe a scenario...",
    suggestions: CONFIG.agents.scenario.capabilities.map(c => c.replace(/\?+$/, "") + "?"),
    followUps: {},
  },
  "/headcount": {
    agentName: CONFIG.agents.workforce.name,
    greeting: CONFIG.agents.workforce.greeting,
    placeholder: "Ask about workforce...",
    suggestions: CONFIG.agents.workforce.capabilities.map(c => c.replace(/\?+$/, "") + "?"),
    followUps: {},
  },
  "/cogs": {
    agentName: CONFIG.agents.cost.name,
    greeting: CONFIG.agents.cost.greeting,
    placeholder: "Ask about costs...",
    suggestions: CONFIG.agents.cost.capabilities.map(c => c.replace(/\?+$/, "") + "?"),
    followUps: {},
  },
  "/workflow": {
    agentName: "Approval & Review Agent",
    greeting: "I'm the Approval & Review Agent. I can help with workflow status, pending approvals, and compliance checks.",
    placeholder: "Ask about approvals...",
    suggestions: [
      "What's pending my approval?",
      "Show me the approval pipeline status",
      "Which submissions have the highest risk flags?",
      "What are the overdue review items?",
    ],
    followUps: {},
  },
};

const DEFAULT_CONTEXT: PageContext = {
  agentName: `${CONFIG.company.short} SDP Agent`,
  greeting: `Hello! I'm the ${CONFIG.company.full} Snowflake Decision Platform advisor. Ask me about any planning dimension.`,
  placeholder: "Ask the SDP Agent...",
  suggestions: [
    "What are the key variances this period?",
    "Which formats need attention on gross margin?",
    "Show me the latest forecast changes",
    "What commodity price signals should I be aware of?",
  ],
  followUps: {},
};

const DEFAULT_FOLLOW_UPS = [
  "Can you generate a proposal for this?",
  "What market signals support this view?",
  "Push this to a new scenario version",
];

function MiniChart({ chart }: { chart: ChartData }) {
  const maxVal = Math.max(...chart.data.map(d => Math.abs(Number(d[chart.yKey]) || 0)));
  if (chart.chartType === "line") {
    const points = chart.data.map((d, i) => {
      const v = Number(d[chart.yKey]) || 0;
      const x = (i / Math.max(1, chart.data.length - 1)) * 240;
      const y = 60 - (v / maxVal) * 50;
      return `${x},${y}`;
    }).join(" ");
    return (
      <svg width="240" height="70" viewBox="0 0 240 70" style={{ width: "100%" }}>
        <polyline fill="none" stroke="var(--accent)" strokeWidth="2" points={points} />
        {chart.data.map((d, i) => {
          const v = Number(d[chart.yKey]) || 0;
          const x = (i / Math.max(1, chart.data.length - 1)) * 240;
          const y = 60 - (v / maxVal) * 50;
          return <circle key={i} cx={x} cy={y} r="3" fill="var(--accent)" />;
        })}
        {chart.data.map((d, i) => {
          const x = (i / Math.max(1, chart.data.length - 1)) * 240;
          return <text key={i} x={x} y="68" textAnchor="middle" fontSize="7" fill="var(--text-muted)">{String(d[chart.xKey])}</text>;
        })}
      </svg>
    );
  }
  // Bar / horizontal-bar
  const barH = chart.chartType === "horizontal-bar" ? 14 : 0;
  if (chart.chartType === "horizontal-bar") {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        {chart.data.map((d, i) => {
          const v = Number(d[chart.yKey]) || 0;
          const pct = (v / maxVal) * 100;
          return (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ fontSize: 9, color: "var(--text-muted)", width: 70, textAlign: "right", flexShrink: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{String(d[chart.xKey])}</span>
              <div style={{ flex: 1, height: barH, background: "var(--bg-card-border)", borderRadius: 3, overflow: "hidden" }}>
                <div style={{ width: `${pct}%`, height: "100%", background: `linear-gradient(90deg, var(--accent), var(--chart-2, #2db9a0))`, borderRadius: 3, transition: "width 300ms" }} />
              </div>
              <span style={{ fontSize: 9, fontWeight: 600, color: "var(--text-primary)", width: 30, fontFeatureSettings: '"tnum"' }}>{v}</span>
            </div>
          );
        })}
      </div>
    );
  }
  // Vertical bars
  return (
    <div style={{ display: "flex", alignItems: "flex-end", gap: 4, height: 60 }}>
      {chart.data.map((d, i) => {
        const v = Number(d[chart.yKey]) || 0;
        const absV = Math.abs(v);
        const pct = (absV / maxVal) * 100;
        return (
          <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
            <span style={{ fontSize: 8, fontWeight: 600, color: v < 0 ? "var(--error)" : "var(--text-primary)", fontFeatureSettings: '"tnum"' }}>{v > 0 ? `+${v}` : v}</span>
            <div style={{ width: "100%", height: `${pct}%`, minHeight: 2, background: v < 0 ? "var(--error)" : "var(--accent)", borderRadius: "3px 3px 0 0", transition: "height 300ms" }} />
            <span style={{ fontSize: 7, color: "var(--text-muted)", textAlign: "center", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "100%" }}>{String(d[chart.xKey])}</span>
          </div>
        );
      })}
    </div>
  );
}

export function AgentChatPanel() {
  const pathname = usePathname();
  const ctx = PAGE_CONTEXT[pathname] || DEFAULT_CONTEXT;

  const [open, setOpen] = useState(false);
  const [maximized, setMaximized] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: "agent", content: ctx.greeting },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>(ctx.suggestions);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const prevPathRef = useRef(pathname);

  // Reset on page change
  useEffect(() => {
    if (pathname !== prevPathRef.current) {
      prevPathRef.current = pathname;
      const newCtx = PAGE_CONTEXT[pathname] || DEFAULT_CONTEXT;
      setMessages([{ role: "agent", content: newCtx.greeting }]);
      setSuggestions(newCtx.suggestions);
      setInput("");
    }
  }, [pathname]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = async (text?: string) => {
    const msg = (text || input).trim();
    if (!msg || loading) return;

    const userMsg: ChatMessage = { role: "user", content: msg };
    const updatedMessages = [...messages, userMsg];
    setMessages(updatedMessages);
    setInput("");
    setSuggestions([]);
    setLoading(true);

    try {
      if (IS_PAGES) { setMessages(prev => [...prev, { role: "agent", content: "Agent chat is unavailable in static mode." }]); setLoading(false); return; }
      const data = await apiFetch<any>("/api/agent-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: msg,
          agentName: ctx.agentName,
          history: updatedMessages.map(m => ({ role: m.role, content: m.content })),
        }),
      });
      const agentMsg: ChatMessage = {
        role: "agent",
        content: data?.response || data?.message || "I couldn't process that request.",
        proposals: !!(data?.proposals && data?.proposals.length > 0),
        highlights: data?.highlights,
        chart: data?.chart || undefined,
      };
      setMessages(prev => [...prev, agentMsg]);
      const followUps = ctx.followUps[msg] || DEFAULT_FOLLOW_UPS;
      setSuggestions(followUps);
    } catch {
      setMessages(prev => [...prev, { role: "agent", content: "Connection error. Please try again." }]);
      setSuggestions(DEFAULT_FOLLOW_UPS);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const handleSaveChart = (msgIdx: number, chart: ChartData) => {
    saveChartToLibrary({
      chartType: chart.chartType as "bar" | "line",
      label: chart.label,
      data: chart.data,
      xKey: chart.xKey,
      yKey: chart.yKey,
    });
    setMessages(prev => prev.map((m, i) => i === msgIdx ? { ...m, chartSaved: true } : m));
  };

  return (
    <>
      {/* FAB button */}
      {!open && (
        <button className="chat-fab" onClick={() => setOpen(true)} aria-label="Open SDP Agent">
          <span style={{ fontSize: 22, lineHeight: 1 }}>✦</span>
        </button>
      )}

      {/* Chat panel */}
      {open && (
        <div className={`chat-panel${maximized ? " maximized" : ""}`}>
          {/* Glass gradient header */}
          <div className="chat-panel-header">
            <div>
              <h3>Cortex Chat</h3>
              <p>{ctx.agentName}</p>
            </div>
            <div style={{ display: "flex", gap: 4 }}>
              <button
                onClick={() => setMaximized(!maximized)}
                style={{ background: "rgba(255,255,255,0.15)", border: "none", borderRadius: "var(--radius-sm)", width: 28, height: 28, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "#fff", transition: "background 100ms" }}
                onMouseOver={e => e.currentTarget.style.background = "rgba(255,255,255,0.25)"}
                onMouseOut={e => e.currentTarget.style.background = "rgba(255,255,255,0.15)"}
                title={maximized ? "Minimize" : "Maximize"}
              >
                {maximized ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
              </button>
              <button
                onClick={() => { setOpen(false); setMaximized(false); }}
                style={{ background: "rgba(255,255,255,0.15)", border: "none", borderRadius: "var(--radius-sm)", width: 28, height: 28, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "#fff", transition: "background 100ms" }}
                onMouseOver={e => e.currentTarget.style.background = "rgba(255,255,255,0.25)"}
                onMouseOut={e => e.currentTarget.style.background = "rgba(255,255,255,0.15)"}
              >
                <X size={14} />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="chat-messages custom-scroll">
            {messages.map((msg, idx) => (
              <div key={idx} style={{ display: "flex", justifyContent: msg.role === "user" ? "flex-end" : "flex-start", marginBottom: 8 }}>
                <div className={msg.role === "user" ? "chat-msg-user" : "chat-msg-agent"}>
                  {msg.role === "user" ? msg.content : renderMarkdown(msg.content)}
                  {msg.highlights && msg.highlights.length > 0 && (
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
                      {msg.highlights.map((h, i) => (
                        <div key={i} style={{ background: "var(--bg-hover)", borderRadius: 8, padding: "6px 10px" }}>
                          <div style={{ fontSize: 9, fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 2 }}>{h.label}</div>
                          <div style={{ fontSize: 14, fontWeight: 700, color: "var(--accent)", fontFeatureSettings: '"tnum"' }}>{h.value}</div>
                          {h.delta && (
                            <div style={{ display: "flex", alignItems: "center", gap: 3, marginTop: 2, fontSize: 10, fontWeight: 600, color: h.delta.startsWith("-") ? "var(--error)" : "var(--success)" }}>
                              <TrendingUp size={10} /> {h.delta}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                  {msg.chart && (
                    <div style={{ marginTop: 12 }}>
                      <div style={{ background: "var(--bg-hover)", borderRadius: "var(--radius-md)", padding: 12, border: "1px solid var(--bg-card-border)" }}>
                        <div style={{ fontSize: 10, fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 8, display: "flex", alignItems: "center", gap: 4 }}>
                          <BarChart2 size={11} /> {msg.chart.label}
                        </div>
                        <MiniChart chart={msg.chart} />
                      </div>
                      <button
                        disabled={msg.chartSaved}
                        onClick={() => handleSaveChart(idx, msg.chart!)}
                        style={{
                          marginTop: 6, display: "flex", alignItems: "center", gap: 5,
                          fontSize: 11, fontWeight: 600, padding: "5px 10px",
                          borderRadius: "var(--radius-sm)", border: "1px solid var(--accent)",
                          background: msg.chartSaved ? "var(--bg-hover)" : "rgba(30,95,160,0.06)",
                          color: msg.chartSaved ? "var(--text-muted)" : "var(--accent)",
                          cursor: msg.chartSaved ? "default" : "pointer",
                          transition: "all 120ms",
                        }}
                      >
                        <BookmarkPlus size={12} />
                        {msg.chartSaved ? "Saved to Chart Library" : "Save to Dashboard"}
                      </button>
                    </div>
                  )}
                  {msg.proposals && (
                    <div style={{ marginTop: 10, padding: "8px 12px", background: "rgba(31,157,99,0.06)", border: "1px solid rgba(31,157,99,0.25)", borderRadius: "var(--radius-sm)", display: "flex", alignItems: "center", gap: 6 }}>
                      <Sparkles size={13} style={{ color: "var(--success)" }} />
                      <span style={{ fontSize: 12, fontWeight: 600, color: "var(--success)" }}>Proposal Generated — view in AI Proposals panel</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {loading && (
              <div style={{ display: "flex", justifyContent: "flex-start", marginBottom: 8 }}>
                <div className="chat-msg-agent" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ width: 6, height: 6, borderRadius: 3, background: "var(--accent)", animation: "pulse-glow 1.5s infinite" }} />
                  <span style={{ color: "var(--text-muted)", fontSize: 12 }}>Thinking...</span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Suggestion chips */}
          {suggestions.length > 0 && !loading && (
            <div style={{ padding: "8px 14px", borderTop: "1px solid var(--bg-card-border)", display: "flex", flexWrap: "wrap", gap: 6 }}>
              {suggestions.map((s, i) => (
                <button key={i} className="chat-suggestion-chip" onClick={() => sendMessage(s)}>
                  {s}
                </button>
              ))}
            </div>
          )}

          {/* Input bar */}
          <div className="chat-input-bar">
            <input
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={ctx.placeholder}
            />
            <button onClick={() => sendMessage()} disabled={loading || !input.trim()}>
              <Send size={15} />
            </button>
          </div>
        </div>
      )}
    </>
  );
}

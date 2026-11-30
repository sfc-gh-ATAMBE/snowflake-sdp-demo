"use client";
import { useState, useRef, useEffect } from "react";
import { Sparkles, ChevronDown, ChevronUp, Maximize2, Minimize2, Send, X } from "lucide-react";
import { apiFetch, IS_PAGES } from "@/lib/api-fetch";
import { CONFIG } from "@/lib/industry-config-data";

const GLOW_KEYFRAMES = `@keyframes advisorPulse { 0%,100% { box-shadow: 0 0 8px 1px rgba(41,181,232,0.25); } 50% { box-shadow: 0 0 18px 4px rgba(41,181,232,0.45), 0 0 30px 8px rgba(41,181,232,0.15); } }`;

interface Signal {
  title: string;
  source: string;
  excerpt?: string;
}

interface ChatMessage {
  role: "user" | "agent";
  content: string;
}

type PanelState = "summary" | "expanded" | "maximized";

export function CfoAdvisorPanel() {
  const [state, setState] = useState<PanelState>("summary");
  const [glowing, setGlowing] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setGlowing(false), 4000);
    return () => clearTimeout(timer);
  }, []);
  const STATIC_NARRATIVE = CONFIG.narrative.cfoAdvisorSignals.map(s => `**${s.split(' — ')[0] || s}**`).join('\n\n') || CONFIG.narrative.cfoAdvisorSignals.join('\n\n');
  const STATIC_SIGNALS: Signal[] = CONFIG.narrative.cfoAdvisorSignals.slice(0, 3).map((s, i) => ({
    title: s.split(' — ')[0] || `Signal ${i + 1}`,
    source: "Cortex Intelligence",
    excerpt: s,
  }));
  const [narrative, setNarrative] = useState(IS_PAGES ? STATIC_NARRATIVE : "");
  const [signals, setSignals] = useState<Signal[]>(IS_PAGES ? STATIC_SIGNALS : []);
  const [loading, setLoading] = useState(!IS_PAGES);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (IS_PAGES) return;
    apiFetch<any>("/api/narrative?phase=executive&type=opening")
      .then(data => {
        if (data) {
          setNarrative(data.narrative || "");
          setSignals(data.signals || []);
        }
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async () => {
    const msg = input.trim();
    if (!msg || chatLoading) return;
    setInput("");
    const userMsg: ChatMessage = { role: "user", content: msg };
    const updated = [...messages, userMsg];
    setMessages(updated);
    setChatLoading(true);
    try {
      if (IS_PAGES) { setChatLoading(false); return; }
      const data = await apiFetch<any>("/api/agent-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: msg, agentName: "Cortex {{CFO_TITLE}} Advisor", history: updated.map(m => ({ role: m.role, content: m.content })) }),
      });
      setMessages(prev => [...prev, { role: "agent", content: data?.response || "Let me look into that." }]);
    } catch {
      setMessages(prev => [...prev, { role: "agent", content: "Connection issue — please try again." }]);
    } finally {
      setChatLoading(false);
    }
  };

  const summaryLine = narrative
    ? narrative.split("\n").find(l => (l.startsWith("**Net sales**") || l.startsWith("**Revenue**")))?.replace(/\*\*/g, "") || narrative.slice(0, 120) + "..."
    : "Loading morning brief...";

  const suggestions = [
    "What's driving management P&L by format?",
    "What are my top risks?",
    "Summarise pending decisions",
  ];

  const renderNarrative = (text: string) =>
    text.split(/(\*\*.*?\*\*)/).map((part, i) =>
      part.startsWith("**") && part.endsWith("**")
        ? <strong key={i} style={{ color: "var(--text-primary)", fontWeight: 600 }}>{part.slice(2, -2)}</strong>
        : <span key={i}>{part}</span>
    );

  // Summary bar — one line
  if (state === "summary") {
    return (
      <>
      {glowing && <style>{GLOW_KEYFRAMES}</style>}
      <div
        onClick={() => setState("maximized")}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: "10px 16px",
          background: "var(--bg-card)",
          border: "1px solid var(--bg-card-border)",
          borderLeft: "3px solid var(--accent)",
          borderRadius: 8,
          cursor: "pointer",
          transition: "box-shadow 1.5s ease, background 0.15s ease",
          boxShadow: glowing ? "0 0 12px 2px rgba(41,181,232,0.35), 0 0 24px 4px rgba(41,181,232,0.15)" : "none",
          animation: glowing ? "advisorPulse 2s ease-in-out infinite" : "none",
        }}
      >
        <Sparkles size={14} style={{ color: "var(--accent)", flexShrink: 0 }} />
        <span style={{ fontSize: 12, fontWeight: 600, color: "var(--accent)", flexShrink: 0 }}>Morning Brief</span>
        <span style={{ fontSize: 12, color: "var(--text-secondary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }}>
          {summaryLine}
        </span>
        <ChevronDown size={14} style={{ color: "var(--text-muted)", flexShrink: 0 }} />
      </div>
      </>
    );  }

  // Expanded or Maximized
  const isMax = state === "maximized";

  return (
    <div style={{
      ...(isMax ? {
        position: "fixed",
        inset: 0,
        zIndex: 50,
        background: "rgba(0,0,0,0.5)",
        backdropFilter: "blur(4px)",
        WebkitBackdropFilter: "blur(4px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 32,
      } : {}),
    }}>
      <div style={{
        background: "var(--bg-card)",
        border: "1px solid var(--bg-card-border)",
        borderLeft: "3px solid var(--accent)",
        borderRadius: isMax ? 12 : 8,
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        ...(isMax ? { width: "100%", maxWidth: 960, maxHeight: "calc(100vh - 64px)" } : {}),
        transition: "all 0.3s ease-in-out",
      }}>
        {/* Header */}
        <div style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "10px 16px",
          borderBottom: "1px solid var(--bg-card-border)",
          background: "var(--bg-secondary)",
        }}>
          <Sparkles size={14} style={{ color: "var(--accent)" }} />
          <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)" }}>{"Cortex {{CFO_TITLE}} Advisor"}</span>
          <span style={{ fontSize: 11, color: "var(--text-muted)" }}>Morning Brief</span>
          <div style={{ marginLeft: "auto", display: "flex", gap: 4 }}>
            <button
              onClick={() => setState(isMax ? "expanded" : "maximized")}
              style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)", padding: 4, display: "flex" }}
              title={isMax ? "Minimize" : "Maximize"}
            >
              {isMax ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
            </button>
            <button
              onClick={() => setState("summary")}
              style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)", padding: 4, display: "flex" }}
              title="Collapse"
            >
              <ChevronUp size={13} />
            </button>
          </div>
        </div>

        {/* Content */}
        <div style={{
          flex: 1,
          overflowY: "auto",
          padding: 16,
          maxHeight: isMax ? undefined : 340,
        }}>
          {loading ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: "12px 0" }}>
              {[1, 2, 3].map(i => <div key={i} className="skeleton" style={{ height: 14, borderRadius: 4, width: `${90 - i * 15}%` }} />)}
            </div>
          ) : (
            <>
              {/* Narrative */}
              <div style={{ fontSize: 13, lineHeight: 1.8, color: "var(--text-secondary)", whiteSpace: "pre-line" }}>
                {renderNarrative(narrative)}
              </div>

              {/* Signals */}
              {signals.length > 0 && (
                <div style={{ marginTop: 16, display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {signals.map((s, i) => (
                    <div key={i} style={{ flex: "1 1 260px", padding: "10px 12px", background: "var(--bg-secondary)", borderRadius: 6, borderLeft: "3px solid var(--accent)" }}>
                      <div style={{ fontSize: 11, fontWeight: 600, color: "var(--text-primary)" }}>{s.title}</div>
                      <div style={{ fontSize: 10, color: "var(--text-muted)", marginTop: 2 }}>{s.source}</div>
                      {s.excerpt && <div style={{ fontSize: 10, color: "var(--text-secondary)", marginTop: 4, lineHeight: 1.5 }}>{s.excerpt}</div>}
                    </div>
                  ))}
                </div>
              )}

              {/* Chat history */}
              {messages.length > 0 && (
                <div style={{ marginTop: 16, borderTop: "1px solid var(--bg-card-border)", paddingTop: 12 }}>
                  {messages.map((m, i) => (
                    <div key={i} style={{ display: "flex", gap: 8, marginBottom: 10 }}>
                      <div style={{
                        width: 22, height: 22, borderRadius: "50%", flexShrink: 0, marginTop: 2,
                        background: m.role === "agent" ? "var(--accent)" : "var(--bg-hover)",
                        display: "flex", alignItems: "center", justifyContent: "center",
                      }}>
                        {m.role === "agent" ? <Sparkles size={10} color="#fff" /> : <span style={{ fontSize: 9, color: "var(--text-muted)" }}>H</span>}
                      </div>
                      <div style={{ fontSize: 12, lineHeight: 1.6, color: m.role === "agent" ? "var(--text-secondary)" : "var(--text-primary)" }}>
                        {renderNarrative(m.content)}
                      </div>
                    </div>
                  ))}
                  {chatLoading && (
                    <div style={{ display: "flex", gap: 4, padding: "8px 0" }}>
                      {[0, 1, 2].map(i => (
                        <div key={i} style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--accent)", opacity: 0.4, animation: `pulse 1s ease-in-out ${i * 0.15}s infinite` }} />
                      ))}
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>
              )}
            </>
          )}
        </div>

        {/* Chat input */}
        <div style={{ padding: "8px 16px 12px", borderTop: "1px solid var(--bg-card-border)" }}>
          {messages.length === 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginBottom: 8 }}>
              {suggestions.map((s) => (
                <button
                  key={s}
                  onClick={() => { setInput(s); inputRef.current?.focus(); }}
                  style={{ fontSize: 10, padding: "3px 8px", borderRadius: 10, background: "var(--bg-secondary)", border: "1px solid var(--bg-card-border)", color: "var(--text-secondary)", cursor: "pointer", whiteSpace: "nowrap" }}
                >
                  {s}
                </button>
              ))}
            </div>
          )}
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <input
              ref={inputRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === "Enter" && handleSend()}
              placeholder="Ask about your business..."
              style={{ flex: 1, fontSize: 12, padding: "8px 12px", background: "var(--bg-secondary)", border: "1px solid var(--bg-card-border)", borderRadius: 6, color: "var(--text-primary)", outline: "none" }}
            />
            <button
              onClick={handleSend}
              disabled={!input.trim() || chatLoading}
              style={{ width: 32, height: 32, borderRadius: 6, border: "none", background: input.trim() ? "var(--accent)" : "var(--bg-hover)", color: input.trim() ? "#fff" : "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center", cursor: input.trim() ? "pointer" : "default" }}
            >
              <Send size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

"use client";
import { useState, useRef, useEffect } from "react";
import { Brain, ChevronDown } from "lucide-react";
import { getCardById, FilterContext } from "@/lib/card-registry";

const AI_CARD_IDS = [
  "agent-revenue-forecast",
  "agent-brand-mix",
  "agent-market-expansion",
];

const INFO_CARD_IDS = [
  "exception-summary",
  "ml-health-summary",
  "intelligence-signals",
  "agent-memory-summary",
  "info-cycle-changes",
  "info-recent-overrides",
];

interface AICommandCenterProps {
  filterCtx: FilterContext;
}

export function AICommandCenter({ filterCtx }: AICommandCenterProps) {
  const [expanded, setExpanded] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const [contentHeight, setContentHeight] = useState(0);

  useEffect(() => {
    if (contentRef.current) {
      setContentHeight(contentRef.current.scrollHeight);
    }
  }, [expanded]);

  const totalProposals = 19;
  const pendingCount = 12;
  const activeAgents = 3;

  return (
    <div style={{ marginTop: 32 }}>
      <button
        onClick={() => setExpanded(e => !e)}
        style={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: "12px 16px",
          background: "var(--bg-secondary)",
          border: "1px solid var(--bg-card-border)",
          borderRadius: expanded ? "8px 8px 0 0" : 8,
          cursor: "pointer",
          color: "var(--text-primary)",
          transition: "border-radius 0.15s ease",
        }}
      >
        <Brain size={16} style={{ color: "var(--accent)" }} />
        <span style={{ fontSize: 13, fontWeight: 600 }}>AI Command Center</span>
        <span style={{ fontSize: 11, color: "var(--text-muted)", marginLeft: 8 }}>
          Proposals: {totalProposals} total · {pendingCount} pending · Agents: {activeAgents} active
        </span>
        <ChevronDown
          size={16}
          style={{
            marginLeft: "auto",
            color: "var(--text-muted)",
            transform: expanded ? "rotate(180deg)" : "rotate(0deg)",
            transition: "transform 0.3s ease-in-out",
          }}
        />
      </button>

      <div style={{
        overflow: "hidden",
        maxHeight: expanded ? contentHeight : 0,
        transition: "max-height 0.3s ease-in-out",
        borderLeft: expanded ? "1px solid var(--bg-card-border)" : "none",
        borderRight: expanded ? "1px solid var(--bg-card-border)" : "none",
        borderBottom: expanded ? "1px solid var(--bg-card-border)" : "none",
        borderRadius: "0 0 8px 8px",
      }}>
        <div ref={contentRef} style={{ padding: 16 }}>
          {/* Agent Cards Row */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginBottom: 12 }}>
            {AI_CARD_IDS.map(id => {
              const card = getCardById(id);
              return card ? <div key={id}>{card.render(filterCtx)}</div> : null;
            })}
          </div>

          {/* Info Cards Row */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: 12 }}>
            {INFO_CARD_IDS.slice(0, 4).map(id => {
              const card = getCardById(id);
              return card ? <div key={id}>{card.render(filterCtx)}</div> : null;
            })}
          </div>

          {/* Bottom Info Cards */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 12 }}>
            {INFO_CARD_IDS.slice(4).map(id => {
              const card = getCardById(id);
              return card ? <div key={id}>{card.render(filterCtx)}</div> : null;
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

"use client";
import { ReactNode } from "react";
import { Loader2 } from "lucide-react";

export function PageHeader({ title, subtitle, badge, right }: { title: string; subtitle?: string; badge?: string; right?: ReactNode }) {
  return (
    <div className="page-header page-header-sticky">
      <div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <h1>{title}</h1>
          {badge && <span className="page-header-badge">{badge}</span>}
        </div>
        {subtitle && <p>{subtitle}</p>}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>{right}</div>
    </div>
  );
}

export function Card({ title, right, children, style, pad = true }: { title?: ReactNode; right?: ReactNode; children: ReactNode; style?: React.CSSProperties; pad?: boolean }) {
  return (
    <div className="card" style={{ padding: pad ? undefined : 0, ...style }}>
      {(title || right) && (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 12, padding: pad ? 0 : "16px 20px 0" }}>
          <h3 style={{ fontSize: 14, fontWeight: 600, color: "var(--text-primary)" }}>{title}</h3>
          {right}
        </div>
      )}
      {children}
    </div>
  );
}

export function Kpi({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: "good" | "bad" | "neutral" }) {
  const color = tone === "good" ? "var(--color-favorable)" : tone === "bad" ? "var(--color-unfavorable)" : "var(--text-muted)";
  return (
    <div className="kpi-card" style={{ flexDirection: "column", alignItems: "flex-start", gap: 4, padding: "14px 16px" }}>
      <span style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: 0.4, color: "var(--text-muted)", fontWeight: 600 }}>{label}</span>
      <span className="tnum" style={{ fontSize: 24, fontWeight: 700, color: "var(--text-primary)" }}>{value}</span>
      {sub && <span style={{ fontSize: 12, color }}>{sub}</span>}
    </div>
  );
}

export function Select<T extends string>({ value, onChange, options, label, width }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label?: string; width?: number }) {
  return (
    <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--text-muted)" }}>
      {label}
      <select value={value} onChange={e => onChange(e.target.value as T)} style={{ fontSize: 12, padding: "5px 8px", borderRadius: 6, border: "1px solid var(--bg-card-border)", background: "var(--bg-card)", color: "var(--text-primary)", width }}>
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div className="segmented-toggle">
      {options.map(o => (
        <button key={o.value} className={`segmented-toggle-item${o.value === value ? " active" : ""}`} data-active={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "good" | "bad" | "warn" | "neutral" | "info" }) {
  const map = { good: ["#E7F6EE", "#1F7A4D"], bad: ["#FCEBEA", "#B3362F"], warn: ["#FEF3E2", "#B45309"], neutral: ["#F0F2F5", "#4B5563"], info: ["#E8F1FB", "#1E5FA0"] }[tone];
  return <span style={{ display: "inline-block", fontSize: 11, fontWeight: 600, padding: "2px 8px", borderRadius: 999, background: map[0], color: map[1], whiteSpace: "nowrap" }}>{children}</span>;
}

export function Loading({ text = "Loading" }: { text?: string }) {
  return <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--text-muted)", fontSize: 13, padding: 24 }}><Loader2 size={16} className="animate-spin" /> {text}</div>;
}
export function ErrorNote({ error }: { error: string }) {
  return <div style={{ color: "var(--error)", fontSize: 13, padding: 16 }}>Could not load data: {error}</div>;
}
export function Note({ children }: { children: ReactNode }) {
  return <p style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 8 }}>{children}</p>;
}

export const th: React.CSSProperties = { textAlign: "right", fontSize: 11, fontWeight: 600, color: "var(--text-muted)", padding: "8px 10px", borderBottom: "1px solid var(--bg-card-border)", whiteSpace: "nowrap", background: "var(--bg-card)", position: "sticky", top: 0, zIndex: 1 };
export const thL: React.CSSProperties = { ...th, textAlign: "left" };
export const td: React.CSSProperties = { textAlign: "right", fontSize: 12, padding: "6px 10px", borderBottom: "1px solid var(--bg-secondary)", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" };
export const tdL: React.CSSProperties = { ...td, textAlign: "left" };

export function Btn({ children, onClick, primary, disabled, small, title }: { children: ReactNode; onClick?: () => void; primary?: boolean; disabled?: boolean; small?: boolean; title?: string }) {
  return (
    <button title={title} disabled={disabled} onClick={onClick} className={primary ? "btn-primary" : "btn-ghost"}
      style={{ fontSize: small ? 11 : 12, padding: small ? "3px 8px" : "6px 12px", display: "inline-flex", alignItems: "center", gap: 6, opacity: disabled ? 0.5 : 1, cursor: disabled ? "default" : "pointer", whiteSpace: "nowrap" }}>
      {children}
    </button>
  );
}

// Variance color: for costs, under (negative) is favorable; for revenue, over is favorable.
export function varTone(v: number, isCost: boolean): "good" | "bad" | "neutral" {
  if (Math.abs(v) < 1) return "neutral";
  return (isCost ? v < 0 : v > 0) ? "good" : "bad";
}
export const toneColor = (t: "good" | "bad" | "neutral") => t === "good" ? "var(--color-favorable)" : t === "bad" ? "var(--color-unfavorable)" : "var(--text-muted)";

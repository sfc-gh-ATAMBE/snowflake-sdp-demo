"use client";
import { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Gauge, TrendingUp, BarChart3, Users, GitBranch, Scale, Brain, CheckSquare, FileText, BookOpen, Settings, Eye } from "lucide-react";
import { useScope } from "@/lib/client";
import { DEPARTMENTS, COST_CENTERS, scopeToParam, parseScope, monthLabel, CLOSE_MONTH } from "@/lib/dims";

export const NAV: { section: string; items: { href: string; label: string; icon: ReactNode }[] }[] = [
  { section: "Planning", items: [
    { href: "/", label: "Executive Dashboard", icon: <Gauge size={15} /> },
    { href: "/revenue", label: "Revenue (Consumption)", icon: <TrendingUp size={15} /> },
    { href: "/opex", label: "OpEx Planning", icon: <BarChart3 size={15} /> },
    { href: "/headcount", label: "Headcount Studio", icon: <Users size={15} /> },
    { href: "/scenarios", label: "Scenarios", icon: <GitBranch size={15} /> },
    { href: "/bva", label: "Budget vs Actual", icon: <Scale size={15} /> },
    { href: "/analyst", label: "Ask Cortex Analyst", icon: <Brain size={15} /> },
    { href: "/workflow", label: "Workflow & Versions", icon: <CheckSquare size={15} /> },
  ] },
  { section: "Reporting", items: [
    { href: "/financial-statements", label: "Financial Statements", icon: <FileText size={15} /> },
  ] },
  { section: "Admin", items: [
    { href: "/admin/chart-of-accounts", label: "Chart of Accounts", icon: <BookOpen size={15} /> },
    { href: "/admin/dimensions", label: "Dimensions & Data", icon: <Settings size={15} /> },
  ] },
];

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { scope, setScope } = useScope();
  return (
    <div style={{ display: "flex", height: "100vh", overflow: "hidden" }}>
      <aside className="sidebar-dark" style={{ width: 232, minWidth: 232, background: "linear-gradient(180deg, #11567F 0%, #1A6FA0 60%, #1D5F8A 100%)", display: "flex", flexDirection: "column", height: "100vh" }}>
        <div style={{ padding: "20px 16px 14px", borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
          <img src="/snowflake-logo.svg" alt="Snowflake" style={{ height: 22, marginBottom: 10, filter: "brightness(0) invert(1)" }} />
          <p style={{ fontSize: 13, color: "#fff", fontWeight: 600 }}>Snowflake Decision Platform</p>
          <p style={{ fontSize: 10, color: "rgba(255,255,255,0.65)", marginTop: 2 }}>Snowflake Finance - FP&A</p>
        </div>
        <div style={{ padding: "10px 16px", borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
          <label style={{ fontSize: 9, textTransform: "uppercase", color: "rgba(255,255,255,0.55)", letterSpacing: 0.5, fontWeight: 600, display: "flex", alignItems: "center", gap: 4 }}><Eye size={10} /> View scope</label>
          <select value={scopeToParam(scope)} onChange={e => setScope(parseScope(e.target.value))}
            style={{ width: "100%", marginTop: 4, fontSize: 12, padding: "5px 6px", borderRadius: 6, background: "rgba(255,255,255,0.1)", color: "#fff", border: "1px solid rgba(255,255,255,0.18)" }}>
            <option value="all" style={{ color: "#000" }}>All cost centers</option>
            <optgroup label="Department" style={{ color: "#000" }}>
              {DEPARTMENTS.map(d => <option key={d.id} value={`dept:${d.id}`} style={{ color: "#000" }}>{d.label}</option>)}
            </optgroup>
            <optgroup label="Cost center" style={{ color: "#000" }}>
              {COST_CENTERS.map(c => <option key={c.id} value={`cc:${c.id}`} style={{ color: "#000" }}>{c.id} {c.label}</option>)}
            </optgroup>
          </select>
          <p style={{ fontSize: 9, color: "rgba(255,255,255,0.5)", marginTop: 4 }}>Row-level visibility applies to OpEx, Headcount and BvA</p>
        </div>
        <nav className="custom-scroll" style={{ flex: 1, overflowY: "auto", padding: "8px 8px 16px" }}>
          {NAV.map(s => (
            <div key={s.section}>
              <div style={{ fontSize: 9, textTransform: "uppercase", letterSpacing: 0.6, color: "rgba(255,255,255,0.45)", padding: "14px 10px 4px", fontWeight: 600 }}>{s.section}</div>
              {s.items.map(i => {
                const active = i.href === "/" ? path === "/" : path.startsWith(i.href);
                return <Link key={i.href} href={i.href} className={`nav-item${active ? " active" : ""}`}>{i.icon}<span>{i.label}</span></Link>;
              })}
            </div>
          ))}
        </nav>
        <div style={{ padding: "10px 16px", borderTop: "1px solid rgba(255,255,255,0.1)", fontSize: 10, color: "rgba(255,255,255,0.6)", lineHeight: 1.5 }}>
          Closing: <b style={{ color: "#fff" }}>{monthLabel(CLOSE_MONTH)}</b> (FY27 Q2)<br />
          Local demo data - public top line, synthetic detail
        </div>
      </aside>
      <main className="custom-scroll" style={{ flex: 1, overflowY: "auto", background: "var(--bg-primary)" }}>
        <div style={{ padding: "20px 28px 40px", display: "flex", flexDirection: "column", gap: 18, maxWidth: 1600 }}>{children}</div>
      </main>
    </div>
  );
}

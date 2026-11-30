"use client";
import { ReactNode, useState, useEffect, useRef, useCallback } from "react";
import { usePathname, useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useCanvasTabs, closeCanvasTab, canvasHref } from "@/lib/canvas-tabs";
import { useApp, MODULES, ROLES, PHASE_WRITE_ROLE, canEditTab, type FpaModule } from "@/lib/context";
import { usePlanning } from "@/lib/planning-context";
import { Umbrella, Moon, Sun, LayoutGrid, RotateCcw, Lock, ChevronDown, ChevronLeft, ChevronRight, Sparkles, Activity, Gauge, Target, TrendingUp, Layers, Users, BarChart3, Building, GitBranch, CheckSquare, Brain, FileText, Table, PieChart, BarChart, Receipt, Award, LineChart, ListOrdered, BarChart2, Settings, BookOpen, Calculator, Palette, GripVertical, LayoutDashboard, Cpu, Zap, Plane, Globe, Fuel, Route, Ticket, FileKey, BarChartHorizontal, Shield, DollarSign, Plug, Calendar, UserCog, Blocks, Package, ShieldCheck, Sigma, Code, Presentation, type LucideIcon } from "lucide-react";
import { DemoScriptPanel } from "@/components/demo-script-panel";
import { IS_PAGES } from "@/lib/api-fetch";

const ICON_MAP: Record<string, LucideIcon> = {
  "gauge": Gauge, "target": Target, "trending-up": TrendingUp, "layers": Layers,
  "users": Users, "bar-chart-3": BarChart3, "building": Building, "git-branch": GitBranch,
  "check-square": CheckSquare, "brain": Brain, "file-text": FileText, "table": Table,
  "pie-chart": PieChart, "bar-chart": BarChart, "receipt": Receipt, "award": Award, "presentation": Presentation,
  "line-chart": LineChart, "list-ordered": ListOrdered, "bar-chart-2": BarChart2,
  "settings": Settings, "book-open": BookOpen, "calculator": Calculator, "rotate-ccw": RotateCcw,
  "activity": Activity, "layout-dashboard": LayoutDashboard, "cpu": Cpu,
  "zap": Zap, "plane": Plane, "globe": Globe, "fuel": Fuel,
  "route": Route, "ticket": Ticket, "file-key": FileKey, "bar-chart-horizontal": BarChartHorizontal,
  "shield": Shield, "lock": Lock, "dollar-sign": DollarSign, "plug": Plug, "calendar": Calendar,
  "user-cog": UserCog, "puzzle": Blocks, "package": Package, "shield-check": ShieldCheck,
  "function-square": Sigma, "code": Code, "umbrella": Umbrella,
};

function ModuleIcon({ name }: { name: string }) {
  const Icon = ICON_MAP[name];
  if (Icon) return <Icon size={15} />;
  return <span style={{ fontSize: 14 }}>{name}</span>;
}
import { AgentChatPanel } from "@/components/agent-chat-panel";
import { ChartSuggestProvider, PinnedCharts, PlanningReport } from "@/components/chart-suggest-pane";

function CollapsibleSection({ title, defaultOpen, collapsed, lightMode, children }: { title: string; defaultOpen: boolean; collapsed?: boolean; lightMode?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  if (collapsed) {
    return <div style={{ borderTop: lightMode ? "1px solid var(--bg-card-border)" : "1px solid rgba(255,255,255,0.06)", padding: "4px 0" }}>{children}</div>;
  }
  return (
    <div>
      <button onClick={() => setOpen(!open)} style={{ width: "100%", display: "flex", alignItems: "center", gap: 6, padding: "8px 20px", fontSize: 10, textTransform: "uppercase", color: lightMode ? "var(--text-muted)" : "rgba(255,255,255,0.45)", letterSpacing: 0.5, fontWeight: 600, background: "transparent", border: "none", cursor: "pointer" }}>
        <ChevronDown size={12} style={{ transform: open ? "rotate(0deg)" : "rotate(-90deg)", transition: "transform 0.2s" }} />
        {title}
      </button>
      {open && children}
    </div>
  );
}



// ─── Drag-to-reorder helper for sidebar nav sections ──────────
function useSortedModules(section: string, modules: FpaModule[]): [FpaModule[], (from: number, to: number) => void] {
  const storageKey = `fdf-nav-order-${section}`;
  const [order, setOrder] = useState<string[]>(() => {
    if (typeof window === "undefined") return modules.map(m => m.id);
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
      if (Array.isArray(saved)) return saved;
    } catch {}
    return modules.map(m => m.id);
  });

  const sorted = [...modules].sort((a, b) => {
    const ai = order.indexOf(a.id);
    const bi = order.indexOf(b.id);
    return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
  });

  const reorder = useCallback((from: number, to: number) => {
    const ids = sorted.map(m => m.id);
    const [moved] = ids.splice(from, 1);
    ids.splice(to, 0, moved);
    setOrder(ids);
    localStorage.setItem(storageKey, JSON.stringify(ids));
  }, [sorted, storageKey]);

  return [sorted, reorder];
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const canvasTabs = useCanvasTabs();
  const openDeck = pathname === "/reports/snowcanvas" ? searchParams.get("deck") : null;
  const isEmbed = searchParams.get("embed") === "1";
  const { currentRole, setCurrentRole, currentPhase, setCurrentPhase } = useApp();
  const { selectedVersion, setSelectedVersion, versions } = usePlanning();
  const [light, setLight] = useState(true);
  const [roleOpen, setRoleOpen] = useState(false);
  const SIDEBAR_PALETTES: { name: string; gradient: string; light?: boolean }[] = [
    { name: "Deep Navy", gradient: "linear-gradient(180deg, #0B2545 0%, #13325B 60%, #172E4A 100%)" },
    { name: "Snowflake Blue", gradient: "linear-gradient(180deg, #11567F 0%, #1A6FA0 60%, #1D5F8A 100%)" },
    { name: "Arctic Teal", gradient: "linear-gradient(180deg, #0E4D64 0%, #137A8C 60%, #166A7A 100%)" },
    { name: "Slate", gradient: "linear-gradient(180deg, #1E293B 0%, #273548 60%, #2D3D50 100%)" },
    { name: "Charcoal", gradient: "linear-gradient(180deg, #18181B 0%, #27272A 60%, #1F1F23 100%)" },
    { name: "Indigo", gradient: "linear-gradient(180deg, #1E1B4B 0%, #312E81 60%, #272463 100%)" },
    { name: "White", gradient: "linear-gradient(180deg, #FFFFFF 0%, #F8FAFC 60%, #F1F5F9 100%)", light: true },
    { name: "Crimson Red", gradient: "linear-gradient(180deg, #7F1D1D 0%, #B91C1C 60%, #991B1B 100%)" },
  ];
  const [sidebarColorIdx, setSidebarColorIdx] = useState(() => {
    if (typeof window !== "undefined") return parseInt(localStorage.getItem("fdf-sidebar-color") || "0", 10);
    return 0;
  });
  const [paletteOpen, setPaletteOpen] = useState(false);
  const isLightSidebar = SIDEBAR_PALETTES[sidebarColorIdx]?.light === true;
  const sc = (dark: string, lt: string) => isLightSidebar ? lt : dark;

  // Sync page-header gradient to sidebar palette selection
  useEffect(() => {
    const palette = SIDEBAR_PALETTES[sidebarColorIdx];
    if (palette) {
      document.documentElement.style.setProperty("--page-header-bg", palette.gradient.replace("180deg", "135deg"));
      document.documentElement.style.setProperty("--page-header-text", palette.light ? "var(--text-primary)" : "#FFFFFF");
      document.documentElement.style.setProperty("--page-header-text-sub", palette.light ? "var(--text-muted)" : "rgba(255,255,255,0.75)");
      document.documentElement.style.setProperty("--page-header-badge-bg", palette.light ? "rgba(0,0,0,0.08)" : "rgba(255,255,255,0.18)");
      document.documentElement.style.setProperty("--page-header-logo-filter", palette.light ? "none" : "brightness(0) invert(1)");
    }
  }, [sidebarColorIdx]);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    if (typeof window !== "undefined") return localStorage.getItem("fdf-sidebar-collapsed") === "1";
    return false;
  });
  const toggleSidebar = () => {
    setSidebarCollapsed(prev => {
      const next = !prev;
      localStorage.setItem("fdf-sidebar-collapsed", next ? "1" : "0");
      return next;
    });
  };

  useEffect(() => {
    document.documentElement.classList.add("light");
    document.documentElement.classList.remove("dark");
  }, []);

  function toggleTheme() {
    const next = !light;
    setLight(next);
    document.documentElement.classList.toggle("light", next);
    document.documentElement.classList.toggle("dark", !next);
  }

  if (isEmbed) {
    return (
      <div style={{ minHeight: "100vh", background: "var(--bg-primary)" }}>
        <main style={{ padding: "24px 32px" }}>
          {children}
        </main>
      </div>
    );
  }

  const sw = sidebarCollapsed ? 56 : 220;

  // Drag-to-reorder nav items
  const planningModules = MODULES.filter(m => !m.section || m.section === "planning");
  const reportModules = MODULES.filter(m => m.section === "reports");
  const adminModules = MODULES.filter(m => m.section === "admin");
  const [sortedPlanning, reorderPlanning] = useSortedModules("planning", planningModules);
  const [sortedReports, reorderReports] = useSortedModules("reports", reportModules);
  const [sortedAdmin, reorderAdmin] = useSortedModules("admin", adminModules);
  const dragRef = useRef<{ section: string; idx: number } | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<{ section: string; idx: number } | null>(null);

  return (
    <div style={{ display: "flex", height: "100vh", overflow: "hidden" }}>
      {/* Sidebar */}
      <aside className={isLightSidebar ? "sidebar-light" : "sidebar-dark"} style={{ width: sw, minWidth: sw, transition: "width 180ms cubic-bezier(0.16,1,0.3,1), min-width 180ms cubic-bezier(0.16,1,0.3,1)", background: SIDEBAR_PALETTES[sidebarColorIdx]?.gradient || SIDEBAR_PALETTES[0].gradient, borderRight: isLightSidebar ? "1px solid var(--bg-card-border)" : "1px solid rgba(255,255,255,0.06)", boxShadow: "var(--shadow-md)", display: "flex", flexDirection: "column", zIndex: 10, height: "100vh", overflow: "hidden" }}>
        {/* Logo + Title */}
        <div style={{ padding: sidebarCollapsed ? "12px 0" : "20px 16px 16px", borderBottom: sc("1px solid rgba(255,255,255,0.08)", "1px solid var(--bg-card-border)"), display: "flex", flexDirection: "column", alignItems: sidebarCollapsed ? "center" : "flex-start", flexShrink: 0 }}>
          <img src={`${process.env.NEXT_PUBLIC_BASE_PATH || ""}/snowflake-logo.svg`} alt="Snowflake" style={{ height: sidebarCollapsed ? 20 : 22, marginBottom: sidebarCollapsed ? 0 : 10, filter: isLightSidebar ? "none" : "brightness(0) invert(1)" }} />
          {!sidebarCollapsed && (
            <>
              <p style={{ fontSize: 13, color: sc("#FFFFFF", "var(--text-primary)"), fontWeight: 600, lineHeight: 1.3 }}>Snowflake Decision Platform</p>
              <p style={{ fontSize: 10, color: sc("rgba(255,255,255,0.6)", "var(--text-muted)"), marginTop: 2 }}>{"{{COMPANY_FULL}}"}</p>
            </>
          )}
        </div>

        {/* Role Selector */}
        {!sidebarCollapsed && (
          <div style={{ padding: "10px 16px", borderBottom: sc("1px solid rgba(255,255,255,0.08)", "1px solid var(--bg-card-border)"), flexShrink: 0 }}>
            <label style={{ fontSize: 9, textTransform: "uppercase", color: sc("rgba(255,255,255,0.5)", "var(--text-muted)"), letterSpacing: 0.5, fontWeight: 600 }}>Persona</label>
            <div style={{ position: "relative", marginTop: 4 }}>
              <button onClick={() => setRoleOpen(!roleOpen)} style={{ width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center", background: sc("rgba(255,255,255,0.08)", "var(--bg-secondary)"), border: sc("1px solid rgba(255,255,255,0.12)", "1px solid var(--bg-card-border)"), borderRadius: 6, padding: "5px 8px", color: sc("#fff", "var(--text-primary)"), fontSize: 12, cursor: "pointer" }}>
                <span>{ROLES.find(r => r.id === currentRole)?.label}</span>
                <ChevronDown size={12} />
              </button>
              {roleOpen && (
                <div style={{ position: "absolute", top: "100%", left: 0, right: 0, zIndex: 20, background: sc("#1A3A5C", "var(--bg-card)"), border: sc("1px solid rgba(255,255,255,0.12)", "1px solid var(--bg-card-border)"), borderRadius: 6, marginTop: 4, overflow: "hidden", boxShadow: "var(--shadow-md)" }}>
                  {ROLES.map(r => (
                    <button key={r.id} onClick={() => { setCurrentRole(r.id); setRoleOpen(false); }} style={{ width: "100%", textAlign: "left", padding: "6px 8px", fontSize: 11, color: r.id === currentRole ? "#29B5E8" : sc("#fff", "var(--text-primary)"), background: "transparent", border: "none", cursor: "pointer" }}>
                      {r.label}
                      <span style={{ display: "block", fontSize: 9, color: sc("rgba(255,255,255,0.5)", "var(--text-muted)") }}>{r.department}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

  

        {/* Module Navigation */}
        <nav style={{ flex: 1, padding: "8px 0", overflowY: "auto", minHeight: 0 }}>
          <CollapsibleSection title="Planning Modules" defaultOpen={true} collapsed={sidebarCollapsed} lightMode={isLightSidebar}>
            {sortedPlanning.map((mod, idx) => {
              const href = mod.slug === "/" ? "/" : mod.slug;
              const isActive = pathname === href || (href !== "/" && pathname.startsWith(href));
              const canWrite = canEditTab(currentRole, currentPhase, mod.id);
              const isDragOver = dragOverIdx?.section === "planning" && dragOverIdx.idx === idx;
              return (
                <div
                  key={mod.id}
                  draggable={!sidebarCollapsed}
                  onDragStart={() => { dragRef.current = { section: "planning", idx }; }}
                  onDragOver={(e) => { e.preventDefault(); setDragOverIdx({ section: "planning", idx }); }}
                  onDragLeave={() => setDragOverIdx(null)}
                  onDrop={() => { if (dragRef.current?.section === "planning") reorderPlanning(dragRef.current.idx, idx); dragRef.current = null; setDragOverIdx(null); }}
                  onDragEnd={() => { dragRef.current = null; setDragOverIdx(null); }}
                  style={{ borderTop: isDragOver ? "2px solid #29B5E8" : "2px solid transparent" }}
                >
                  <Link href={href} className={`nav-item${isActive ? " active" : ""}`}
                    title={sidebarCollapsed ? mod.label : undefined}
                    style={{ display: "flex", alignItems: "center", justifyContent: sidebarCollapsed ? "center" : "flex-start", gap: sidebarCollapsed ? 0 : 8, padding: sidebarCollapsed ? "10px 0" : "7px 16px", fontSize: 12, textDecoration: "none", margin: sidebarCollapsed ? "1px 4px" : "1px 6px", borderRadius: "var(--radius-sm)" }}>
                    {!sidebarCollapsed && <GripVertical size={11} style={{ opacity: 0.3, cursor: "grab", flexShrink: 0 }} />}
                    <ModuleIcon name={mod.icon} />
                    {!sidebarCollapsed && <span style={{ flex: 1 }}>{mod.label}</span>}
                    {!sidebarCollapsed && mod.aiAugmented && <span style={{ fontSize: 8, background: "rgba(41,181,232,0.15)", color: "#29B5E8", padding: "1px 5px", borderRadius: 6, fontWeight: 600 }}>AI</span>}
                    {!sidebarCollapsed && !canWrite && <Lock size={9} style={{ color: sc("rgba(255,255,255,0.3)", "var(--text-muted)") }} />}
                  </Link>
                </div>
              );
            })}
          </CollapsibleSection>

          <CollapsibleSection title="Reports" defaultOpen={false} collapsed={sidebarCollapsed} lightMode={isLightSidebar}>
            {sortedReports.map((mod, idx) => {
              const href = mod.slug;
              const isActive = pathname === href && !(mod.id === "snowcanvas" && openDeck);
              const isDragOver = dragOverIdx?.section === "reports" && dragOverIdx.idx === idx;
              return (
                <div
                  key={mod.id}
                  draggable={!sidebarCollapsed}
                  onDragStart={() => { dragRef.current = { section: "reports", idx }; }}
                  onDragOver={(e) => { e.preventDefault(); setDragOverIdx({ section: "reports", idx }); }}
                  onDragLeave={() => setDragOverIdx(null)}
                  onDrop={() => { if (dragRef.current?.section === "reports") reorderReports(dragRef.current.idx, idx); dragRef.current = null; setDragOverIdx(null); }}
                  onDragEnd={() => { dragRef.current = null; setDragOverIdx(null); }}
                  style={{ borderTop: isDragOver ? "2px solid #29B5E8" : "2px solid transparent" }}
                >
                  <Link href={href} className={`nav-item${isActive ? " active" : ""}`}
                    title={sidebarCollapsed ? mod.label : undefined}
                    style={{ display: "flex", alignItems: "center", justifyContent: sidebarCollapsed ? "center" : "flex-start", gap: sidebarCollapsed ? 0 : 8, padding: sidebarCollapsed ? "10px 0" : "7px 16px", fontSize: 12, textDecoration: "none", margin: sidebarCollapsed ? "1px 4px" : "1px 6px", borderRadius: "var(--radius-sm)" }}>
                    {!sidebarCollapsed && <GripVertical size={11} style={{ opacity: 0.3, cursor: "grab", flexShrink: 0 }} />}
                    <ModuleIcon name={mod.icon} />
                    {!sidebarCollapsed && <span style={{ flex: 1 }}>{mod.label}</span>}
                  </Link>
                  {/* Open SnowCanvas decks: one closable tab each; closing returns to the SnowCanvas studio */}
                  {mod.id === "snowcanvas" && !sidebarCollapsed && canvasTabs.map(t => {
                    const on = openDeck === t.id;
                    return (
                      <div key={t.id} className={`nav-item${on ? " active" : ""}`} style={{ display: "flex", alignItems: "center", gap: 6, margin: "1px 6px 1px 22px", padding: "5px 8px 5px 12px", borderRadius: "var(--radius-sm)", fontSize: 11.5, borderLeft: "2px solid #29B5E8" }}>
                        <Link href={canvasHref(t.id)} title={t.title} style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "inherit", textDecoration: "none" }}>{t.title}</Link>
                        <button aria-label={`Close ${t.title}`} title="Close canvas" onClick={() => { closeCanvasTab(t.id); if (on) router.push("/reports/snowcanvas"); }}
                          style={{ background: "none", border: 0, color: "inherit", opacity: 0.6, cursor: "pointer", fontSize: 13, lineHeight: 1, padding: "0 2px" }}>×</button>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </CollapsibleSection>

          <CollapsibleSection title="Admin" defaultOpen={false} collapsed={sidebarCollapsed} lightMode={isLightSidebar}>
            {sortedAdmin.map((mod, idx) => {
              const href = mod.slug;
              const isActive = pathname === href;
              const isDragOver = dragOverIdx?.section === "admin" && dragOverIdx.idx === idx;
              return (
                <div
                  key={mod.id}
                  draggable={!sidebarCollapsed}
                  onDragStart={() => { dragRef.current = { section: "admin", idx }; }}
                  onDragOver={(e) => { e.preventDefault(); setDragOverIdx({ section: "admin", idx }); }}
                  onDragLeave={() => setDragOverIdx(null)}
                  onDrop={() => { if (dragRef.current?.section === "admin") reorderAdmin(dragRef.current.idx, idx); dragRef.current = null; setDragOverIdx(null); }}
                  onDragEnd={() => { dragRef.current = null; setDragOverIdx(null); }}
                  style={{ borderTop: isDragOver ? "2px solid #29B5E8" : "2px solid transparent" }}
                >
                  <Link href={href} className={`nav-item${isActive ? " active" : ""}`}
                    title={sidebarCollapsed ? mod.label : undefined}
                    style={{ display: "flex", alignItems: "center", justifyContent: sidebarCollapsed ? "center" : "flex-start", gap: sidebarCollapsed ? 0 : 8, padding: sidebarCollapsed ? "10px 0" : "7px 16px", fontSize: 12, textDecoration: "none", margin: sidebarCollapsed ? "1px 4px" : "1px 6px", borderRadius: "var(--radius-sm)" }}>
                    {!sidebarCollapsed && <GripVertical size={11} style={{ opacity: 0.3, cursor: "grab", flexShrink: 0 }} />}
                    <ModuleIcon name={mod.icon} />
                    {!sidebarCollapsed && <span style={{ flex: 1 }}>{mod.label}</span>}
                  </Link>
                </div>
              );
            })}
          </CollapsibleSection>
        </nav>

        {/* Footer */}
        <div style={{ flexShrink: 0, borderTop: sc("1px solid rgba(255,255,255,0.06)", "1px solid var(--bg-card-border)") }}>
          {!sidebarCollapsed && paletteOpen && (
            <div className="sidebar-palette">
              {SIDEBAR_PALETTES.map((p, i) => (
                <button key={p.name} className={`sidebar-palette-swatch${i === sidebarColorIdx ? " active" : ""}`} title={p.name} style={{ background: p.gradient }} onClick={() => { setSidebarColorIdx(i); localStorage.setItem("fdf-sidebar-color", String(i)); }} />
              ))}
            </div>
          )}
          <div style={{ display: "flex", alignItems: "center" }}>
            <button onClick={toggleTheme} style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: sidebarCollapsed ? "center" : "flex-start", gap: 6, background: "transparent", border: "none", color: sc("rgba(255,255,255,0.5)", "var(--text-muted)"), fontSize: 10, cursor: "pointer", padding: sidebarCollapsed ? "8px 0" : "8px 16px" }}>
              {light ? <Moon size={12} /> : <Sun size={12} />}
              {!sidebarCollapsed && (light ? "Dark Mode" : "Light Mode")}
            </button>
            {!sidebarCollapsed && (
              <button onClick={() => setPaletteOpen(!paletteOpen)} style={{ background: "transparent", border: "none", color: paletteOpen ? "#29B5E8" : sc("rgba(255,255,255,0.5)", "var(--text-muted)"), cursor: "pointer", padding: "8px", display: "flex", alignItems: "center" }} title="Sidebar color">
                <Palette size={12} />
              </button>
            )}
          </div>
          <button onClick={toggleSidebar} className="sidebar-collapse-btn">
            {sidebarCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
            {!sidebarCollapsed && "Collapse"}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main style={{ flex: 1, padding: "24px 32px", overflowY: "auto", position: "relative", background: "var(--bg-primary)" }}>
        {IS_PAGES && (
          <div style={{ background: "linear-gradient(135deg, #EFF6FF, #F0FDFA)", border: "1px solid #BAE6FD", borderRadius: 8, padding: "10px 16px", marginBottom: 20, display: "flex", alignItems: "center", gap: 10, fontSize: 13, color: "#0C4A6E" }}>
            <span style={{ fontSize: 16 }}>&#9432;</span>
            <span>Viewing demo data &mdash; <strong>connect to Snowflake</strong> for live planning, write-back, and AI features.</span>
          </div>
        )}
        <ChartSuggestProvider>
          {children}
          <PlanningReport />
          <PinnedCharts />
        </ChartSuggestProvider>
        {!IS_PAGES && <AgentChatPanel />}
      </main>
      {currentRole === "admin" && <DemoScriptPanel />}
    </div>
  );
}

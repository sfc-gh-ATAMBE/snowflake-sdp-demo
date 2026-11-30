"use client";
import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from "react";
import { type Scope, parseScope, scopeToParam } from "@/lib/dims";

// ---- Formatting ----------------------------------------------------------
export const fmtM = (v: number, d = 1) => `${v < 0 ? "-" : ""}$${(Math.abs(v) / 1e6).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d })}M`;
export const fmtB = (v: number) => `$${(v / 1e9).toFixed(2)}B`;
export const fmtK = (v: number) => `${v < 0 ? "-" : ""}$${Math.round(Math.abs(v) / 1e3).toLocaleString("en-US")}K`;
export const fmtNum = (v: number, d = 0) => v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
export const fmtPct = (v: number, d = 1) => `${v >= 0 ? "+" : ""}${(v * 100).toFixed(d)}%`;
export const fmtSignedM = (v: number, d = 1) => `${v >= 0 ? "+" : "-"}$${(Math.abs(v) / 1e6).toFixed(d)}M`;
export const fmtTs = (s: string) => new Date(s).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

// ---- Scope context (replaces persona switching) -------------------------
const ScopeCtx = createContext<{ scope: Scope; setScope: (s: Scope) => void }>({ scope: { kind: "all" }, setScope: () => {} });
export function ScopeProvider({ children }: { children: ReactNode }) {
  const [scope, setScopeState] = useState<Scope>({ kind: "all" });
  useEffect(() => { setScopeState(parseScope(localStorage.getItem("sdp-scope"))); }, []);
  const setScope = (s: Scope) => { setScopeState(s); localStorage.setItem("sdp-scope", scopeToParam(s)); };
  return <ScopeCtx.Provider value={{ scope, setScope }}>{children}</ScopeCtx.Provider>;
}
export const useScope = () => useContext(ScopeCtx);

// ---- Data fetching -------------------------------------------------------
export async function api<T>(url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await res.json();
  if (!res.ok) throw new Error(j.error || res.statusText);
  return j as T;
}
export function useApi<T>(url: string | null, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const load = useCallback(() => {
    if (!url) return;
    setLoading(true);
    api<T>(url).then(d => { setData(d); setError(null); }).catch(e => setError(String(e.message || e))).finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, ...deps]);
  useEffect(() => { load(); }, [load]);
  return { data, error, loading, reload: load, setData };
}

// Versions that exist in the store (a locked snapshot appears after Workflow lock).
export function useVersions() {
  const { data } = useApi<{ versions: { id: string; label: string; kind: string; status: string }[] }>("/api/meta");
  return data?.versions ?? null;
}

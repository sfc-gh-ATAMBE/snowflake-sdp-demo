"use client";
import { useState } from "react";
import { apiFetch, IS_PAGES } from "@/lib/api-fetch";
import DataActivationWizard from "@/components/data-activation-wizard";

export default function AdminPage() {
  const [resetting, setResetting] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [showWizard, setShowWizard] = useState(false);

  const handleReset = async () => {
    if (!confirm("This will DELETE all plan data and GL actuals, then re-seed with fresh demo data. Continue?")) return;
    if (IS_PAGES) return;
    setResetting(true);
    setResult(null);
    try {
      const data = await apiFetch<any>("/api/admin/demo-reset", { method: "POST" });
      if (data && !data.error) {
        setResult("Demo data reset successfully. All plan entries and GL actuals have been re-seeded.");
      } else {
        setResult(`Error: ${data?.message || "Unknown error"}`);
      }
    } catch (err: any) {
      setResult(`Error: ${err.message}`);
    } finally {
      setResetting(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div>
        <h1 style={{ font: "var(--font-heading)", color: "var(--text-primary)", margin: 0 }}>Admin</h1>
        <p style={{ font: "var(--font-body)", color: "var(--text-muted)", marginTop: 4 }}>System administration and demo management</p>
      </div>

      {/* Demo Reset Section */}
      <div style={{ background: "var(--bg-card)", border: "1px solid var(--bg-card-border)", borderRadius: 8, padding: 20 }}>
        <h2 style={{ fontSize: 14, fontWeight: 600, color: "var(--text-primary)", margin: "0 0 8px" }}>Data Activation</h2>
        <p style={{ fontSize: 12, color: "var(--text-secondary)", margin: "0 0 16px" }}>
          Run the 4-step activation wizard to verify database connectivity, validate schema, check data integrity, and trigger recalculation.
        </p>
        <button onClick={() => setShowWizard(true)} className="btn-primary" style={{ padding: "8px 20px", fontSize: 12, borderRadius: 6 }}>
          Activate Data
        </button>
      </div>

      {showWizard && <DataActivationWizard onClose={() => setShowWizard(false)} />}

      {/* Demo Reset Section */}
      <div style={{ background: "var(--bg-card)", border: "1px solid var(--bg-card-border)", borderRadius: 8, padding: 20 }}>
        <h2 style={{ fontSize: 14, fontWeight: 600, color: "var(--text-primary)", margin: "0 0 8px" }}>Demo Reset</h2>
        <p style={{ fontSize: 12, color: "var(--text-secondary)", margin: "0 0 16px" }}>
          Reset all plan data and GL actuals to the initial demo state. This will delete any manual edits and re-seed with baseline values across all 4 plan versions, 12 months, and all dimension intersections.
        </p>
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-5)" }}>
          <button
            onClick={handleReset}
            disabled={resetting}
            style={{
              background: "var(--error)", color: "#fff", border: "none", borderRadius: 6,
              padding: "8px 16px", fontSize: 13, fontWeight: 600, cursor: resetting ? "wait" : "pointer",
              opacity: resetting ? 0.7 : 1,
            }}
          >
            {resetting ? "Resetting..." : "Reset Demo Data"}
          </button>
          {result && (
            <span style={{ fontSize: 12, color: result.startsWith("Error") ? "var(--error)" : "var(--success)" }}>
              {result}
            </span>
          )}
        </div>
      </div>

      {/* Data Status Section */}
      <div style={{ background: "var(--bg-card)", border: "1px solid var(--bg-card-border)", borderRadius: 8, padding: 20 }}>
        <h2 style={{ fontSize: 14, fontWeight: 600, color: "var(--text-primary)", margin: "0 0 8px" }}>Data Status</h2>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
          <StatusCard label="Plan Versions" value="4" detail="AOP, Working, Board v1, Q3 RFC" />
          <StatusCard label="Dimensions" value="3" detail="Entity (5) × Brand (6) × Tier (4)" />
          <StatusCard label="Periods" value="12" detail="2026-01 through 2026-12" />
        </div>
      </div>
    </div>
  );
}

function StatusCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div style={{ background: "var(--bg-primary)", border: "1px solid var(--bg-card-border)", borderRadius: 6, padding: 12 }}>
      <div style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>{label}</div>
      <div style={{ fontSize: 24, fontWeight: 700, color: "var(--text-primary)", margin: "4px 0" }}>{value}</div>
      <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>{detail}</div>
    </div>
  );
}

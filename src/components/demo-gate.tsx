"use client";
import { useState, useEffect, ReactNode } from "react";
import { IS_PAGES } from "@/lib/api-fetch";

const DEMO_PWD = "{{DEMO_PASSWORD}}";
const EXPIRY = "{{DEMO_EXPIRY}}";
const CONTACT = "{{DEMO_CONTACT}}";
const STORAGE_KEY = "fdf-demo-auth";

function isExpired() {
  return new Date() > new Date(EXPIRY + "T23:59:59");
}

export function DemoGate({ children }: { children: ReactNode }) {
  const [authed, setAuthed] = useState(false);
  const [input, setInput] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!IS_PAGES) { setAuthed(true); return; }
    if (isExpired()) return;
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved === DEMO_PWD) setAuthed(true);
    } catch {}
  }, []);

  if (!IS_PAGES) return <>{children}</>;

  if (isExpired()) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg, #0B2545, #13325B)", fontFamily: "system-ui, -apple-system, sans-serif" }}>
        <div style={{ textAlign: "center", maxWidth: 420, padding: 40 }}>
          <div style={{ width: 56, height: 56, borderRadius: "50%", background: "rgba(251,113,133,0.15)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 24px" }}>
            <span style={{ fontSize: 28 }}>&#128274;</span>
          </div>
          <h2 style={{ color: "#fff", fontSize: 20, fontWeight: 700, marginBottom: 8 }}>Demo Access Expired</h2>
          <p style={{ color: "rgba(255,255,255,0.6)", fontSize: 14, lineHeight: 1.6, marginBottom: 24 }}>
            This demo environment has expired. To request renewed access or schedule a live walkthrough, please contact:
          </p>
          <a href={`mailto:${CONTACT}?subject=FDF%20Demo%20Access%20Request`} style={{ display: "inline-block", padding: "12px 28px", background: "#29B5E8", color: "#fff", borderRadius: 8, fontSize: 14, fontWeight: 600, textDecoration: "none" }}>
            {CONTACT}
          </a>
          <p style={{ color: "rgba(255,255,255,0.3)", fontSize: 11, marginTop: 32 }}>Snowflake Decision Platform by Snowflake</p>
        </div>
      </div>
    );
  }

  if (authed) return <>{children}</>;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input === DEMO_PWD) {
      try { sessionStorage.setItem(STORAGE_KEY, DEMO_PWD); } catch {}
      setAuthed(true);
    } else {
      setError("Incorrect password");
      setInput("");
    }
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg, #0B2545, #13325B)", fontFamily: "system-ui, -apple-system, sans-serif" }}>
      <div style={{ textAlign: "center", maxWidth: 380, padding: 40 }}>
        <img src={`${process.env.NEXT_PUBLIC_BASE_PATH || ""}/snowflake-logo.svg`} alt="Snowflake" style={{ height: 28, filter: "brightness(0) invert(1)", marginBottom: 32 }} />
        <h2 style={{ color: "#fff", fontSize: 20, fontWeight: 700, marginBottom: 6 }}>Snowflake Decision Platform</h2>
        <p style={{ color: "rgba(255,255,255,0.5)", fontSize: 13, marginBottom: 28 }}>Enter the demo password to continue</p>
        <form onSubmit={handleSubmit}>
          <input
            type="password"
            value={input}
            onChange={e => { setInput(e.target.value); setError(""); }}
            placeholder="Password"
            autoFocus
            style={{ width: "100%", padding: "12px 16px", fontSize: 14, background: "rgba(255,255,255,0.08)", border: error ? "1px solid #f87171" : "1px solid rgba(255,255,255,0.15)", borderRadius: 8, color: "#fff", outline: "none", marginBottom: 8, boxSizing: "border-box" }}
          />
          {error && <p style={{ color: "#f87171", fontSize: 12, margin: "0 0 8px", textAlign: "left" }}>{error}</p>}
          <button type="submit" style={{ width: "100%", padding: "12px", fontSize: 14, fontWeight: 600, background: "#29B5E8", color: "#fff", border: "none", borderRadius: 8, cursor: "pointer" }}>
            Enter Demo
          </button>
        </form>
        <p style={{ color: "rgba(255,255,255,0.3)", fontSize: 11, marginTop: 32 }}>Access expires {new Date(EXPIRY).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</p>
      </div>
    </div>
  );
}

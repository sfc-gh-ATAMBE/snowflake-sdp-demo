// Workflow: department submissions, approvals and monthly forecast lock.
// Statuses and timestamps only; no people or role titles are recorded.
import { all, one, run, tx, audit } from "./db.ts";
import { DEPARTMENTS, COST_CENTERS, fyMonths, label, CLOSE_MONTH } from "../lib/dims.ts";
import { placeholders } from "./db.ts";

const FY27 = fyMonths(27);
export const SNAPSHOT = { id: "FC_AUG26", label: "Aug Forecast (locked)", lastActual: CLOSE_MONTH };

export function workflow() {
  const versions = all<{ id: string; label: string; kind: string; status: string; updated_at: string }>("SELECT id, label, kind, status, updated_at FROM version ORDER BY sort");
  const totals = (v: string) => one<{ r: number }>(`SELECT SUM(revenue) r FROM fact_revenue WHERE version = ? AND month IN (${placeholders(FY27.length)})`, v, ...FY27)?.r ?? 0;
  const opex = (v: string) => one<{ o: number }>(`SELECT SUM(amount) o FROM fact_opex WHERE version = ? AND month IN (${placeholders(FY27.length)})`, v, ...FY27)?.o ?? 0;
  const deptOpex = (v: string) => new Map(all<{ cc: string; o: number }>(`SELECT cc, SUM(amount) o FROM fact_opex WHERE version = ? AND month IN (${placeholders(FY27.length)}) GROUP BY cc`, v, ...FY27)
    .reduce((m, r) => { const d = COST_CENTERS.find(c => c.id === r.cc)!.dept; m.set(d, (m.get(d) ?? 0) + r.o); return m; }, new Map<string, number>()));
  const wf = deptOpex("WF"), jul = deptOpex("FC_JUL26");
  const subs = all<{ dept: string; status: string; updated_at: string; note: string | null }>("SELECT dept, status, updated_at, note FROM submission WHERE version = 'WF'");
  return {
    versions: versions.map(v => ({ ...v, fy27Revenue: v.id === "ACT" || v.id === "PLAN_FY26" ? null : totals(v.id), fy27Opex: v.id === "ACT" || v.id === "PLAN_FY26" ? null : opex(v.id) })),
    submissions: DEPARTMENTS.map(d => { const s = subs.find(x => x.dept === d.id); return { dept: d.id, label: d.label, group: d.group, status: s?.status ?? "Draft", updated_at: s?.updated_at ?? "", note: s?.note ?? null, wf: wf.get(d.id) ?? 0, jul: jul.get(d.id) ?? 0 }; }),
    audit: all<{ id: number; ts: string; module: string; action: string; detail: string }>("SELECT * FROM audit ORDER BY id DESC LIMIT 60"),
    wfStatus: versions.find(v => v.id === "WF")?.status ?? "Draft",
    snapshotExists: versions.some(v => v.id === SNAPSHOT.id),
  };
}

const TRANSITIONS: Record<string, { from: string[]; to: string }> = {
  submit: { from: ["Draft", "Returned"], to: "Submitted" },
  approve: { from: ["Submitted"], to: "Approved" },
  return: { from: ["Submitted", "Approved"], to: "Returned" },
};

export function transition(action: string, dept: string, note?: string) {
  const t = TRANSITIONS[action]; if (!t) throw new Error("Unknown action");
  if (one<{ status: string }>("SELECT status FROM version WHERE id = 'WF'")?.status === "Locked") throw new Error("Working forecast is locked; reopen it first");
  const cur = one<{ status: string }>("SELECT status FROM submission WHERE version = 'WF' AND dept = ?", dept)?.status ?? "Draft";
  if (!t.from.includes(cur)) throw new Error(`${label.dept(dept)} is ${cur}; cannot ${action}`);
  const now = new Date().toISOString();
  run("INSERT INTO submission VALUES ('WF',?,?,?,?) ON CONFLICT(version, dept) DO UPDATE SET status = excluded.status, updated_at = excluded.updated_at, note = excluded.note", dept, t.to, now, action === "return" ? String(note ?? "").slice(0, 300) || null : null);
  audit("Workflow", `${t.to}`, `${label.dept(dept)} working forecast ${t.to.toLowerCase()}${note ? `: ${note}` : ""}`);
}

export function lockForecast(force: boolean) {
  const open = all<{ dept: string }>("SELECT dept FROM submission WHERE version = 'WF' AND status != 'Approved'");
  if (open.length && !force) throw new Error(`${open.length} department(s) not yet approved: ${open.map(o => label.dept(o.dept)).join(", ")}`);
  if (one("SELECT 1 x FROM version WHERE id = ?", SNAPSHOT.id)) throw new Error("Aug Forecast is already locked");
  const now = new Date().toISOString();
  tx(() => {
    for (const t of ["fact_opex", "fact_other"]) run(`INSERT INTO ${t} SELECT ?, ${t === "fact_opex" ? "month, cc, cat, amount" : "month, line, amount"} FROM ${t} WHERE version = 'WF'`, SNAPSHOT.id);
    run("INSERT INTO fact_revenue SELECT ?, month, product, segment, entity, units, price, revenue FROM fact_revenue WHERE version = 'WF'", SNAPSHOT.id);
    run("INSERT INTO version VALUES (?,?,?,?,?,?,?,?)", SNAPSHOT.id, SNAPSHOT.label, "forecast", 27, SNAPSHOT.lastActual, "Locked", now, 6);
    run("UPDATE version SET sort = 7 WHERE id = 'WF'");
    run("UPDATE version SET status = 'Locked', updated_at = ? WHERE id = 'WF'", now);
  });
  audit("Workflow", "Locked version", `Aug Forecast locked${open.length ? ` with ${open.length} department(s) not approved` : ""}; snapshot stored for BvA and reporting`);
}

export function reopen() {
  const now = new Date().toISOString();
  tx(() => {
    run("UPDATE version SET status = 'Draft', updated_at = ? WHERE id = 'WF'", now);
    run("UPDATE submission SET status = 'Draft', updated_at = ?, note = NULL WHERE version = 'WF'", now);
  });
  audit("Workflow", "Working forecast reopened", "Next cycle opened; all departments reset to Draft");
}

export function existingVersions() {
  return all<{ id: string; label: string; kind: string; status: string }>("SELECT id, label, kind, status FROM version ORDER BY sort");
}

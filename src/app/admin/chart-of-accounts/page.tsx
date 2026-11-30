"use client";
import { PageHeader, Card, Loading, th, thL, td, tdL, Note, Badge } from "@/components/ui";
import { useApi, fmtNum } from "@/lib/client";
import { CATEGORIES, FUNCTIONS, DEPARTMENTS } from "@/lib/dims";

type Meta = { usage: { cat: string; ccs: number; rows: number }[] };

export default function ChartOfAccountsPage() {
  const { data } = useApi<Meta>("/api/meta?full=1");
  return (
    <>
      <PageHeader title="Chart of Accounts" subtitle="Planning accounts mapped from Workday GL. Every cost center x account rolls up to a GAAP P&L line by its department's function." badge="Admin" />
      <Card title="Operating expense accounts">
        {!data ? <Loading /> : (
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr><th style={thL}>GL account</th><th style={thL}>Planning account</th><th style={thL}>Type</th><th style={thL}>Planned in</th><th style={th}>Cost centers using</th><th style={th}>Working forecast rows</th></tr></thead>
            <tbody>{CATEGORIES.map(c => {
              const u = data.usage.find(x => x.cat === c.id);
              return (
                <tr key={c.id} className="table-row-hover"><td style={tdL}>{c.gl}</td><td style={tdL}><b>{c.label}</b></td><td style={tdL}><Badge tone={c.kind === "HC" ? "info" : "neutral"}>{c.kind === "HC" ? "Headcount" : "Non-headcount"}</Badge></td>
                  <td style={tdL}>{c.kind === "HC" ? "Headcount Studio" : c.id === "HST" ? "OpEx (driver: % of revenue for hosting regions)" : "OpEx Planning"}</td>
                  <td style={td}>{fmtNum(u?.ccs ?? 0)}</td><td style={td}>{fmtNum(u?.rows ?? 0)}</td></tr>
              );
            })}</tbody>
          </table>
        )}
      </Card>
      <Card title="P&L mapping">
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr><th style={thL}>P&L line</th><th style={thL}>Source</th><th style={thL}>Departments</th></tr></thead>
          <tbody>
            <tr><td style={tdL}><b>Product revenue</b></td><td style={tdL}>Consumption: units x effective price by product, segment, entity</td><td style={tdL}>-</td></tr>
            <tr><td style={tdL}><b>Professional services & other revenue</b></td><td style={tdL}>Planned at total level</td><td style={tdL}>-</td></tr>
            {FUNCTIONS.map(f => <tr key={f.id}><td style={tdL}><b>{f.label}</b></td><td style={tdL}>All planning accounts in these departments</td><td style={{ ...tdL, whiteSpace: "normal" }}>{DEPARTMENTS.filter(d => d.fn === f.id).map(d => d.label).join(", ")}</td></tr>)}
          </tbody>
        </table>
        <Note>GL account numbers are illustrative.</Note>
      </Card>
    </>
  );
}

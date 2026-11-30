"use client";
import { ReportFrame, SlideSpec } from "@/components/reports/pro/frame";
import { StatementTable, HBars, TRow, Legend } from "@/components/reports/pro/charts";
import { useReport, csvM, fmtBig, fmtPct, fmtPp, pct } from "@/components/reports/pro/kit";
import { aiTable, LINE, Scen, Slice, REV_LABEL } from "@/components/reports/pro/cube";

type Kpi = { id: string; label: string; line: string; cost?: boolean; ratio?: boolean; get?: (s: Scen, sl: Slice) => number; fmt?: (x: number) => string };

export default function KpiScorecardPage() {
  const r = useReport();
  const { cube, cur, cmp, slice, periodLabel, scope, v, panel, actions, scenLabel } = r;
  const fy: Slice = { ...slice, months: Array.from({ length: 12 }, (_, i) => i + 1) };
  const KPIS: Kpi[] = [
    { id: "ns", label: `${REV_LABEL}`, line: "ns" }, { id: "gp", label: "Gross profit", line: "gp" }, { id: "gm", label: "Gross margin", line: "gm", ratio: true },
    { id: "opex", label: "Operating expenses", line: "opex", cost: true }, { id: "ebitda", label: "EBITDA", line: "ebitda" }, { id: "ebitdam", label: "EBITDA margin", line: "ebitdam", ratio: true },
    { id: "ebit", label: "EBIT", line: "ebit" }, { id: "ebitm", label: "EBIT margin", line: "ebitm", ratio: true }, { id: "ni", label: "Net income", line: "ni" },
    { id: "people", label: "People cost", line: "people", cost: true, get: (s, sl) => cube ? cube.people(s, sl) : 0 },
    { id: "fte", label: "FTE (derived)", line: "people", cost: true, get: (s, sl) => cube ? cube.fte(s, sl) : 0, fmt: x => Math.round(x).toLocaleString("en-US") },
  ];
  const val = (k: Kpi, s: Scen, sl: Slice = slice) => k.get ? k.get(s, sl) : k.cost ? -v(k.line, s, sl) : v(k.line, s, sl);
  const show = (k: Kpi, x: number) => k.fmt ? k.fmt(x) : k.ratio ? `${x.toFixed(1)}%` : fmtBig(x);
  /** performance % vs comparison, oriented so + is good */
  const perf = (k: Kpi, a: number, b: number) => k.ratio ? a - b : (k.cost ? -1 : 1) * pct(a, b);
  const status = (p: number, k: Kpi) => k.ratio ? (p >= -0.1 ? "On track" : p >= -0.5 ? "At risk" : "Off track") : (p >= -0.25 ? "On track" : p >= -2 ? "At risk" : "Off track");

  const data = KPIS.map(k => {
    const a = val(k, cur), b = val(k, cmp), le = val(k, "LE", fy), bu = val(k, "BU", fy);
    const p = perf(k, a, b), pf = perf(k, le, bu);
    return { k, a, b, le, bu, p, pf, st: status(pf, k), spark: cube ? Array.from({ length: 12 }, (_, i) => val(k, "LE", { ...slice, months: [i + 1] })) : [] };
  });
  const tone = (p: number) => p >= 0 ? "pos" as const : "neg" as const;
  const rows: TRow[] = data.map(d => {
    const max = Math.max(Math.abs(d.a), Math.abs(d.b)) * 1.12 || 1;
    return {
      key: d.k.id, label: d.k.label, level: d.k.ratio ? "ratio" : "leaf",
      cells: [
        { t: "num", text: show(d.k, d.a) }, { t: "num", text: show(d.k, d.b), tone: "muted" },
        { t: "num", text: d.k.ratio ? fmtPp(d.p) : fmtPct(d.p), tone: tone(d.p) },
        d.k.ratio || d.k.cost ? { t: "text", text: "" } : { t: "bullet", v: Math.abs(d.a), target: Math.abs(d.b), max },
        { t: "num", text: show(d.k, d.le) }, { t: "num", text: show(d.k, d.bu), tone: "muted" },
        { t: "num", text: d.k.ratio ? fmtPp(d.pf) : fmtPct(d.pf), tone: tone(d.pf) },
        { t: "text", text: `${d.st === "On track" ? "●" : d.st === "At risk" ? "◐" : "○"} ${d.st}` },
        { t: "spark", values: d.spark, split: cube?.last },
      ],
    } as TRow;
  });
  const off = data.filter(d => d.st !== "On track");
  const slides: SlideSpec[] = !cube ? [] : [
    {
      id: "scorecard", wide: true,
      title: off.length ? `${data.length - off.length} of ${data.length} KPIs on track for the full year — ${off.slice(0, 2).map(d => d.k.label.toLowerCase()).join(" and ")} need${off.length === 1 ? "s" : ""} action` : `All ${data.length} KPIs on track for the full year`,
      subtitle: `${periodLabel} ${scenLabel(cur)} vs ${cmp} and FY${cube.meta.year} latest estimate vs budget · status on full-year outlook`,
      legend: <Legend items={[{ kind: "AC", label: "Bullet: actual vs comparison marker" }, { kind: "POS", label: "Better" }, { kind: "NEG", label: "Worse" }]} />,
      body: <StatementTable labelW={180} rows={rows} onPick={row => { const k = KPIS.find(x => x.id === row.key)!; panel.drill({ label: k.label, line: k.line, abs: k.cost }); }}
        cols={[{ label: scenLabel(cur), w: 80, group: periodLabel.toUpperCase() }, { label: cmp, w: 80, group: periodLabel.toUpperCase() }, { label: "vs " + cmp, w: 66, group: periodLabel.toUpperCase() }, { label: "", w: 110, group: periodLabel.toUpperCase(), align: "center" },
          { label: "LE", w: 80, group: "FULL YEAR" }, { label: "BU", w: 80, group: "FULL YEAR" }, { label: "vs BU", w: 66, group: "FULL YEAR" }, { label: "Status", w: 90, group: "FULL YEAR", align: "left" }, { label: "Jan–Dec", w: 90, group: "FULL YEAR", align: "center" }]} />,
      note: "Status: on track within 0.25% (0.1pp for margins) of budget, at risk within 2% (0.5pp), off track beyond. Performance is oriented so + is always good (lower cost = better).",
      csv: [["KPI", scenLabel(cur), cmp, "Perf %", "FY LE", "FY BU", "FY perf %", "Status"], ...data.map(d => [d.k.label, d.k.ratio || d.k.fmt ? d.a.toFixed(2) : csvM(d.a), d.k.ratio || d.k.fmt ? d.b.toFixed(2) : csvM(d.b), d.p.toFixed(2), d.k.ratio || d.k.fmt ? d.le.toFixed(2) : csvM(d.le), d.k.ratio || d.k.fmt ? d.bu.toFixed(2) : csvM(d.bu), d.pf.toFixed(2), d.st])],
    },
    {
      id: "outlook", title: `Full-year outlook vs budget: ${[...data].sort((a, b) => a.pf - b.pf)[0]?.k.label} is the weakest KPI (${[...data].sort((a, b) => a.pf - b.pf)[0]?.k.ratio ? fmtPp([...data].sort((a, b) => a.pf - b.pf)[0].pf) : fmtPct([...data].sort((a, b) => a.pf - b.pf)[0]?.pf ?? 0)})`,
      subtitle: `FY${cube.meta.year} LE vs BU performance (+ = better) · % (margins in pp)`,
      body: <HBars labelW={170} rows={[...data].sort((a, b) => a.pf - b.pf).map(d => ({ key: d.k.id, label: d.k.label, value: d.pf, right: d.st }))} fmt={x => `${x >= 0 ? "+" : "−"}${Math.abs(x).toFixed(1)}`}
        onPick={row => { const k = KPIS.find(x => x.id === row.key)!; panel.drill({ label: `${k.label} (full year)`, line: k.line, abs: k.cost, slice: { months: fy.months } }); }} />,
    },
  ];

  const auto = !cube ? [] : [
    `${data.length - off.length}/${data.length} KPIs on track on the full-year outlook.`,
    ...off.slice(0, 4).map(d => `${d.k.label}: LE ${show(d.k, d.le)} vs BU ${show(d.k, d.bu)} (${d.k.ratio ? fmtPp(d.pf) : fmtPct(d.pf)}) — ${d.st.toLowerCase()}.`),
  ];
  const context = !cube ? "" : [
    `Scope: ${scope}. Period: ${periodLabel}. Current=${scenLabel(cur)}, comparison=${cmp}. Performance oriented so + is good.`,
    aiTable(["KPI", scenLabel(cur), cmp, "perf", "FY LE", "FY BU", "FY perf", "status"], data.map(d => [d.k.label, d.a, d.b, d.p, d.le, d.bu, d.pf, d.st])),
  ].join("\n\n");

  return (
    <ReportFrame report="KPI Scorecard" panel={panel} slides={slides} context={context} autoInsights={auto} actions={actions}
      suggested={["Which KPIs need management action this month?", "What would it take to bring EBIT back on track?", "Are margins holding while sales are behind?", "Write the KPI section of the monthly management report"]} />
  );
}

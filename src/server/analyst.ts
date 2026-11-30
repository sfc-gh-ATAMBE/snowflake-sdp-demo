// Ask Cortex Analyst (local demo mode): questions are matched to a curated library of
// governed queries that run live against the demo tables. The SQL shown is the SQL executed.
// Connected to Snowflake, this would call Cortex Analyst over a semantic view instead.
import { all } from "./db.ts";
import { label, CLOSE_MONTH, fyMonths, COST_CENTERS, DEPARTMENTS, addMonths, monthLabel } from "../lib/dims.ts";

type Col = { key: string; label: string; fmt?: "money" | "pct" | "int" | "text" };
type Intent = { id: string; question: string; keywords: string[]; run: () => { sql: string; rows: Record<string, unknown>[]; columns: Col[]; answer: string; chart?: { x: string; y: string } } };

const inList = (ms: string[]) => ms.map(m => `'${m}'`).join(", ");
const M = (v: number) => `${v < 0 ? "-" : ""}$${(Math.abs(v) / 1e6).toLocaleString("en-US", { maximumFractionDigits: 1 })}M`;
const FY27 = fyMonths(27), FY26 = fyMonths(26);
const ccDeptCase = `CASE ${COST_CENTERS.map(c => `WHEN cc = '${c.id}' THEN '${c.dept}'`).join(" ")} END`;
const deptName = (d: unknown) => label.dept(String(d));

const INTENTS: Intent[] = [
  {
    id: "rev_q", question: "What was product revenue by quarter this fiscal year?", keywords: ["revenue", "quarter", "product", "q1", "q2", "quarterly"],
    run: () => {
      const sql = `SELECT CASE WHEN month IN (${inList(FY27.slice(0, 3))}) THEN 'Q1 FY27' WHEN month IN (${inList(FY27.slice(3, 6))}) THEN 'Q2 FY27' END AS quarter,\n       SUM(revenue) AS product_revenue\nFROM fact_revenue\nWHERE version = 'ACT' AND month IN (${inList(FY27.filter(m => m <= CLOSE_MONTH))})\nGROUP BY 1 ORDER BY 1`;
      const rows = all<{ quarter: string; product_revenue: number }>(sql);
      const py = all<{ v: number }>(`SELECT SUM(revenue) v FROM fact_revenue WHERE version = 'ACT' AND month IN (${inList(FY26.slice(3, 6))})`)[0].v;
      const q2 = rows.find(r => r.quarter === "Q2 FY27")?.product_revenue ?? 0;
      return { sql, rows, columns: [{ key: "quarter", label: "Quarter" }, { key: "product_revenue", label: "Product revenue", fmt: "money" }], answer: `Product revenue was ${M(rows[0]?.product_revenue ?? 0)} in Q1 FY27 and ${M(q2)} in Q2 FY27, up ${((q2 / py - 1) * 100).toFixed(0)}% year over year.`, chart: { x: "quarter", y: "product_revenue" } };
    },
  },
  {
    id: "top_var", question: `What were the biggest opex variances vs forecast in ${monthLabel(CLOSE_MONTH)}?`, keywords: ["variance", "variances", "biggest", "largest", "over", "under", "forecast", "july", "jul", "bva", "miss"],
    run: () => {
      const sql = `SELECT a.cc, a.cat, a.amount AS actual, f.amount AS forecast, a.amount - f.amount AS variance\nFROM fact_opex a\nJOIN fact_opex f ON f.version = 'FC_JUL26' AND f.month = a.month AND f.cc = a.cc AND f.cat = a.cat\nWHERE a.version = 'ACT' AND a.month = '${CLOSE_MONTH}'\nORDER BY ABS(a.amount - f.amount) DESC\nLIMIT 6`;
      const rows = all<{ cc: string; cat: string; actual: number; forecast: number; variance: number }>(sql).map(r => ({ ...r, cc: label.cc(r.cc), cat: label.cat(r.cat) }));
      return { sql, rows, columns: [{ key: "cc", label: "Cost center" }, { key: "cat", label: "Category" }, { key: "actual", label: "Actual", fmt: "money" }, { key: "forecast", label: "Jul Fcst", fmt: "money" }, { key: "variance", label: "Variance", fmt: "money" }],
        answer: `The largest variance was ${rows[0].cc} ${rows[0].cat} at ${rows[0].variance > 0 ? "+" : ""}${M(rows[0].variance)}, followed by ${rows[1].cc} ${rows[1].cat} (${rows[1].variance > 0 ? "+" : ""}${M(rows[1].variance)}). Use Budget vs Actual to see the drivers and draft commentary.` };
    },
  },
  {
    id: "ai_trend", question: "How is AI Services revenue trending?", keywords: ["ai", "cortex", "trend", "trending", "services", "growth"],
    run: () => {
      const ms = Array.from({ length: 12 }, (_, i) => addMonths(CLOSE_MONTH, i - 11));
      const sql = `SELECT month, SUM(revenue) AS ai_revenue\nFROM fact_revenue\nWHERE version = 'ACT' AND product = 'AIS' AND month IN (${inList(ms)})\nGROUP BY month ORDER BY month`;
      const rows = all<{ month: string; ai_revenue: number }>(sql);
      const first = rows[0].ai_revenue, last = rows[rows.length - 1].ai_revenue;
      return { sql, rows: rows.map(r => ({ ...r, month: monthLabel(r.month) })), columns: [{ key: "month", label: "Month" }, { key: "ai_revenue", label: "AI Services revenue", fmt: "money" }], answer: `AI Services revenue grew from ${M(first)} to ${M(last)} per month over the last 12 months (${((Math.pow(last / first, 1 / 11) - 1) * 100).toFixed(1)}% compound monthly growth).`, chart: { x: "month", y: "ai_revenue" } };
    },
  },
  {
    id: "hc_dept", question: "What is headcount by department?", keywords: ["headcount", "employees", "people", "hc", "department", "staff"],
    run: () => {
      const sql = `SELECT ${ccDeptCase} AS dept, COUNT(*) AS headcount\nFROM employee\nWHERE hire_month <= '${CLOSE_MONTH}' AND (term_month IS NULL OR term_month > '${CLOSE_MONTH}')\nGROUP BY 1 ORDER BY 2 DESC`;
      const rows = all<{ dept: string; headcount: number }>(sql).map(r => ({ ...r, dept: deptName(r.dept) }));
      const tot = rows.reduce((s, r) => s + r.headcount, 0);
      return { sql, rows, columns: [{ key: "dept", label: "Department" }, { key: "headcount", label: "Headcount", fmt: "int" }], answer: `Headcount is ${tot.toLocaleString()} at the end of ${monthLabel(CLOSE_MONTH)}. ${rows[0].dept} is the largest department with ${rows[0].headcount.toLocaleString()}.`, chart: { x: "dept", y: "headcount" } };
    },
  },
  {
    id: "slipped", question: "Which open reqs have slipped?", keywords: ["reqs", "req", "slipped", "slip", "hiring", "tbh", "delayed", "open"],
    run: () => {
      const sql = `SELECT ${ccDeptCase} AS dept, COUNT(*) AS slipped_reqs, SUM(base) AS annual_base\nFROM tbh\nWHERE orig_start < start_month AND status != 'cancelled'\nGROUP BY 1 ORDER BY 2 DESC`;
      const rows = all<{ dept: string; slipped_reqs: number; annual_base: number }>(sql).map(r => ({ ...r, dept: deptName(r.dept) }));
      const n = rows.reduce((s, r) => s + r.slipped_reqs, 0);
      return { sql, rows, columns: [{ key: "dept", label: "Department" }, { key: "slipped_reqs", label: "Slipped reqs", fmt: "int" }, { key: "annual_base", label: "Annual base", fmt: "money" }], answer: n ? `${n} open reqs start later than originally planned, mostly in ${rows[0].dept}. Headcount Studio proposes a start-lag assumption for them.` : "No open reqs have slipped." };
    },
  },
  {
    id: "hosting_pct", question: "What is cloud hosting cost as a % of product revenue?", keywords: ["hosting", "cloud", "cost", "margin", "gross", "percent", "%", "infrastructure"],
    run: () => {
      const ms = FY27;
      const sql = `SELECT o.month, SUM(o.amount) AS hosting_cor, r.rev AS product_revenue, SUM(o.amount) * 1.0 / r.rev AS pct\nFROM fact_opex o\nJOIN (SELECT month, SUM(revenue) rev FROM fact_revenue WHERE version = 'WF' GROUP BY month) r ON r.month = o.month\nWHERE o.version = 'WF' AND o.cat = 'HST' AND o.cc LIKE '11%' AND o.month IN (${inList(ms)})\nGROUP BY o.month ORDER BY o.month`;
      const rows = all<{ month: string; hosting_cor: number; product_revenue: number; pct: number }>(sql);
      const avgA = rows.filter(r => r.month <= CLOSE_MONTH), avgF = rows.filter(r => r.month > CLOSE_MONTH);
      const avg = (rs: typeof rows) => rs.reduce((s, r) => s + r.hosting_cor, 0) / rs.reduce((s, r) => s + r.product_revenue, 0);
      return { sql, rows: rows.map(r => ({ ...r, month: monthLabel(r.month) })), columns: [{ key: "month", label: "Month" }, { key: "hosting_cor", label: "Hosting (cost of revenue)", fmt: "money" }, { key: "product_revenue", label: "Product revenue", fmt: "money" }, { key: "pct", label: "% of revenue", fmt: "pct" }],
        answer: `Customer-facing hosting is ${(avg(avgA) * 100).toFixed(1)}% of product revenue year to date and ${(avg(avgF) * 100).toFixed(1)}% in the Aug-Jan forecast (working forecast).`, chart: { x: "month", y: "pct" } };
    },
  },
  {
    id: "fn_plan", question: "How does the FY27 forecast compare to plan by function?", keywords: ["plan", "function", "forecast", "fy27", "budget", "vs", "compare", "opex"],
    run: () => {
      const fnCase = `CASE ${COST_CENTERS.map(c => `WHEN cc = '${c.id}' THEN '${DEPARTMENTS.find(d => d.id === c.dept)!.fn}'`).join(" ")} END`;
      const sql = `SELECT ${fnCase} AS fn,\n       SUM(CASE WHEN version = 'WF' THEN amount END) AS forecast,\n       SUM(CASE WHEN version = 'PLAN_FY27' THEN amount END) AS plan\nFROM fact_opex\nWHERE version IN ('WF', 'PLAN_FY27') AND month IN (${inList(FY27)})\nGROUP BY 1`;
      const rows = all<{ fn: string; forecast: number; plan: number }>(sql).map(r => ({ fn: label.fn(r.fn), forecast: r.forecast, plan: r.plan, variance: r.forecast - r.plan }));
      const tot = rows.reduce((s, r) => s + r.variance, 0);
      return { sql, rows, columns: [{ key: "fn", label: "Function" }, { key: "forecast", label: "Working forecast", fmt: "money" }, { key: "plan", label: "FY27 Plan", fmt: "money" }, { key: "variance", label: "Variance", fmt: "money" }], answer: `Total costs are forecast ${tot >= 0 ? "above" : "below"} plan by ${M(Math.abs(tot))}. ${rows.sort((x, y) => Math.abs(y.variance) - Math.abs(x.variance))[0].fn} has the largest gap (${M(rows[0].variance)})${rows[0].fn === "Cost of Revenue" ? ", driven by consumption-linked hosting" : ""}.` };
    },
  },
  {
    id: "tne", question: "What is T&E spend by department this year vs last year?", keywords: ["t&e", "travel", "entertainment", "tne", "expenses", "last year"],
    run: () => {
      const ytd = FY27.filter(m => m <= CLOSE_MONTH), py = FY26.slice(0, ytd.length);
      const sql = `SELECT ${ccDeptCase} AS dept,\n       SUM(CASE WHEN month IN (${inList(ytd)}) THEN amount END) AS ytd,\n       SUM(CASE WHEN month IN (${inList(py)}) THEN amount END) AS prior_ytd\nFROM fact_opex\nWHERE version = 'ACT' AND cat = 'TNE'\nGROUP BY 1 ORDER BY 2 DESC`;
      const rows = all<{ dept: string; ytd: number; prior_ytd: number }>(sql).map(r => ({ dept: deptName(r.dept), ytd: r.ytd, prior_ytd: r.prior_ytd, growth: r.prior_ytd ? r.ytd / r.prior_ytd - 1 : 0 }));
      const t = rows.reduce((s, r) => s + r.ytd, 0), p = rows.reduce((s, r) => s + r.prior_ytd, 0);
      return { sql, rows, columns: [{ key: "dept", label: "Department" }, { key: "ytd", label: "FY27 YTD", fmt: "money" }, { key: "prior_ytd", label: "FY26 same period", fmt: "money" }, { key: "growth", label: "Growth", fmt: "pct" }], answer: `T&E is ${M(t)} year to date, ${((t / p - 1) * 100).toFixed(0)}% above the same period last year. ${rows[0].dept} accounts for ${((rows[0].ytd / t) * 100).toFixed(0)}%.` };
    },
  },
];

export function suggestions() { return INTENTS.map(i => i.question); }

export function ask(question: string) {
  const q = question.toLowerCase();
  const exact = INTENTS.find(i => i.question.toLowerCase() === q);
  const scored = INTENTS.map(i => ({ i, s: i.keywords.reduce((s, k) => s + (new RegExp(`(^|[^a-z])${k.replace(/[.*+?^${}()|[\]\\&%]/g, "\\$&")}([^a-z]|$)`).test(q) ? (k.length > 3 ? 2 : 1) : 0), 0) })).sort((x, y) => y.s - x.s);
  const hit = exact ?? (scored[0].s >= 2 ? scored[0].i : undefined);
  if (!hit) return { matched: false, answer: "That question isn't in the local query library yet. Connected to Snowflake, Cortex Analyst would generate SQL from the semantic view. Try one of these:", suggestions: scored.slice(0, 3).map(s => s.i.question) };
  return { matched: true, question: hit.question, ...hit.run() };
}

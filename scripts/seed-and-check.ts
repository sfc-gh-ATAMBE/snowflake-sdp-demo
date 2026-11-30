// Seeds data/sdp.db and checks that synthetic detail ties to the public anchors.
// Run: npm run seed   (node --experimental-strip-types scripts/seed-and-check.ts)
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { seed, PUBLIC } from "../src/server/seed.ts";
import { fyMonths, COST_CENTERS, DEPARTMENTS } from "../src/lib/dims.ts";

const file = path.join(process.cwd(), "data", "sdp.db");
fs.mkdirSync(path.dirname(file), { recursive: true });
for (const f of [file, file + "-wal", file + "-shm"]) if (fs.existsSync(f)) fs.rmSync(f);
const db = new DatabaseSync(file);
const { ms } = seed(db);
console.log(`Seeded in ${ms} ms`);

let fails = 0;
const check = (name: string, got: number, want: number, tolPct = 0.5) => {
  const ok = Math.abs(got - want) <= Math.abs(want) * tolPct / 100;
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}: ${got.toFixed(1)} vs ${want.toFixed(1)}`);
};
const sum = (sql: string, ...p: (string | number)[]) => ((db.prepare(sql).get(...p) as { v: number }).v ?? 0) / 1e6;
const inList = (ms: string[]) => ms.map(m => `'${m}'`).join(",");

for (const fy of [25, 26, 27]) PUBLIC.productRevenueQ[fy].forEach((q, i) => {
  const ms = fyMonths(fy).slice(i * 3, i * 3 + 3);
  check(`ACT product revenue FY${fy} Q${i + 1}`, sum(`SELECT SUM(revenue) v FROM fact_revenue WHERE version='ACT' AND month IN (${inList(ms)})`), q);
});
const fnOf: Record<string, string> = Object.fromEntries(COST_CENTERS.map(c => [c.id, DEPARTMENTS.find(d => d.id === c.dept)!.fn]));
for (const fy of [25, 26]) for (const [fn, want] of Object.entries(PUBLIC.opexFY[fy])) {
  const ccs = Object.keys(fnOf).filter(c => fnOf[c] === fn);
  check(`ACT ${fn} FY${fy}`, sum(`SELECT SUM(amount) v FROM fact_opex WHERE version='ACT' AND month IN (${inList(fyMonths(fy))}) AND cc IN (${inList(ccs)})`), want, 0.05);
}
for (const fy of [25, 26]) check(`ACT PS revenue FY${fy}`, sum(`SELECT SUM(amount) v FROM fact_other WHERE version='ACT' AND line='PS_REV' AND month IN (${inList(fyMonths(fy))})`), PUBLIC.psRevenueFY[fy], 1);
for (const [v, want] of [["PLAN_FY27", PUBLIC.fy27Guidance.initial], ["FC_MAY26", PUBLIC.fy27Guidance.afterQ1], ["WF", PUBLIC.fy27Guidance.afterQ2]] as [string, number][])
  check(`${v} FY27 product revenue`, sum(`SELECT SUM(revenue) v FROM fact_revenue WHERE version=? AND month IN (${inList(fyMonths(27))})`, v), want);
for (const [m, want] of Object.entries(PUBLIC.headcountJan)) {
  const n = (db.prepare("SELECT COUNT(*) n FROM employee WHERE hire_month <= ? AND (term_month IS NULL OR term_month > ?)").get(m, m) as { n: number }).n;
  check(`Headcount end ${m}`, n, want, 0.5);
}
const counts = db.prepare("SELECT (SELECT COUNT(*) FROM fact_opex) opex, (SELECT COUNT(*) FROM fact_revenue) rev, (SELECT COUNT(*) FROM je) je, (SELECT COUNT(*) FROM employee) emp, (SELECT COUNT(*) FROM tbh) tbh").get();
console.log("Row counts:", counts);
db.close();
if (fails) { console.error(`${fails} tie-out check(s) failed`); process.exit(1); }
console.log("All tie-out checks passed");

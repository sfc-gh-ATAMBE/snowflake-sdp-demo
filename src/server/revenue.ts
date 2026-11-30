// Consumption revenue: product x segment x entity, units x price.
import { all, run, tx, audit, placeholders } from "./db.ts";
import { PRODUCTS, fyMonths, CLOSE_MONTH, addMonths, label } from "../lib/dims.ts";
import { decomposeVariance } from "../lib/calc/variance-decomposition.ts";
import { methodPreview } from "./opex.ts";

const FY27 = fyMonths(27);
const FC = FY27.filter(m => m > CLOSE_MONTH);

function byProductMonth(version: string, months: string[], seg?: string, ent?: string) {
  const f: string[] = []; const p: string[] = [];
  if (seg) { f.push("AND segment = ?"); p.push(seg); }
  if (ent) { f.push("AND entity = ?"); p.push(ent); }
  const rows = all<{ month: string; product: string; units: number; revenue: number }>(
    `SELECT month, product, SUM(units) units, SUM(revenue) revenue FROM fact_revenue WHERE version = ? AND month IN (${placeholders(months.length)}) ${f.join(" ")} GROUP BY month, product`, version, ...months, ...p);
  const m = new Map<string, { units: number; revenue: number }>();
  for (const r of rows) m.set(`${r.product}|${r.month}`, r);
  return m;
}

// Log-linear trend on trailing 12 actual months -> monthly growth rate.
function baselineGrowth(product: string): number {
  const months = Array.from({ length: 12 }, (_, i) => addMonths(CLOSE_MONTH, i - 11));
  const a = byProductMonth("ACT", months);
  const ys = months.map(m => Math.log(a.get(`${product}|${m}`)?.revenue || 1));
  const n = ys.length, xm = (n - 1) / 2, ym = ys.reduce((s, y) => s + y, 0) / n;
  const slope = ys.reduce((s, y, i) => s + (i - xm) * (y - ym), 0) / ys.reduce((s, _, i) => s + (i - xm) ** 2, 0);
  return Math.exp(slope) - 1;
}

export function revenueView(seg?: string, ent?: string) {
  const versions = ["ACT", "PLAN_FY27", "FC_MAY26", "FC_JUL26", "WF"];
  const data = Object.fromEntries(versions.map(v => [v, byProductMonth(v, FY27, seg, ent)]));
  const prior = byProductMonth("ACT", fyMonths(26), seg, ent);
  const monthly = FY27.map((m, i) => {
    const row: Record<string, number | string | null> = { month: m };
    for (const v of versions) {
      const tot = PRODUCTS.reduce((s, p) => s + (data[v].get(`${p.id}|${m}`)?.revenue ?? 0), 0);
      row[v] = v === "ACT" && m > CLOSE_MONTH ? null : tot;
    }
    row.PRIOR = PRODUCTS.reduce((s, p) => s + (prior.get(`${p.id}|${fyMonths(26)[i]}`)?.revenue ?? 0), 0);
    return row;
  });
  const growthOf = (v: string, p: string, ms: string[]) => {
    const g = ms.map(m => { const cur = data[v].get(`${p}|${m}`)?.revenue ?? 0, prev = (data[v].get(`${p}|${addMonths(m, -1)}`) ?? byProductMonth("ACT", [addMonths(m, -1)], seg, ent).get(`${p}|${addMonths(m, -1)}`))?.revenue ?? 0; return prev ? cur / prev - 1 : 0; });
    return g.reduce((a, b) => a + b, 0) / (g.length || 1);
  };
  const drivers = PRODUCTS.map(p => {
    const jul = data.ACT.get(`${p.id}|${CLOSE_MONTH}`);
    const julF = data.FC_JUL26.get(`${p.id}|${CLOSE_MONTH}`);
    const fy = (v: string) => FY27.reduce((s, m) => s + (data[v].get(`${p.id}|${m}`)?.revenue ?? 0), 0);
    const actualPrice = jul ? jul.revenue / jul.units : 0, fcPrice = julF ? julF.revenue / julF.units : 0;
    const dec = jul && julF ? decomposeVariance(
      { entityId: "ALL", buId: p.id, periodKey: CLOSE_MONTH, revenue: jul.revenue, volume: jul.units, price: actualPrice },
      { entityId: "ALL", buId: p.id, periodKey: CLOSE_MONTH, revenue: julF.revenue, volume: julF.units, price: fcPrice }, "THREE_FACTOR") : null;
    return {
      product: p.id, label: p.label, unit: p.unit,
      julActual: jul?.revenue ?? 0, julUnits: jul?.units ?? 0, julPrice: actualPrice, julForecast: julF?.revenue ?? 0,
      julVolumeEffect: dec?.factors.find(f => f.name === "VOLUME")?.value ?? 0, julPriceEffect: dec?.factors.find(f => f.name === "PRICE")?.value ?? 0,
      trailingGrowth: growthOf("ACT", p.id, FY27.filter(m => m <= CLOSE_MONTH).slice(-3)),
      forecastGrowth: growthOf("WF", p.id, FC),
      baselineGrowth: baselineGrowth(p.id),
      fyWf: fy("WF"), fyPlan: fy("PLAN_FY27"), fyJul: fy("FC_JUL26"), fyPrior: fyMonths(26).reduce((s, m) => s + (prior.get(`${p.id}|${m}`)?.revenue ?? 0), 0),
    };
  });
  const grid = PRODUCTS.map(p => ({ product: p.id, label: p.label, unit: p.unit, values: FY27.map(m => { const r = data.WF.get(`${p.id}|${m}`); return { revenue: r?.revenue ?? 0, units: r?.units ?? 0 }; }) }));
  return { months: FY27, closeMonth: CLOSE_MONTH, monthly, drivers, grid, filtered: !!(seg || ent) };
}

// Recompute WF forecast months from July actuals using monthly growth + price change by product.
export function applyDrivers(growth: Record<string, number>, priceChg: Record<string, number>, apply: boolean) {
  for (const v of [...Object.values(growth), ...Object.values(priceChg)]) if (!Number.isFinite(v) || Math.abs(v) > 0.3) throw new Error("Growth and price inputs must be between -30% and +30%");
  const cells = all<{ month: string; product: string; segment: string; entity: string; units: number; price: number; revenue: number }>(
    `SELECT * FROM fact_revenue WHERE version = 'WF' AND month IN (${placeholders(FY27.length)})`, ...FY27);
  const tot = new Map<string, number>(); for (const c of cells) tot.set(`${c.product}|${c.month}`, (tot.get(`${c.product}|${c.month}`) ?? 0) + c.revenue);
  const newTot = new Map<string, number>();
  for (const p of PRODUCTS) {
    const g = growth[p.id] ?? 0; const pc = priceChg[p.id] ?? 0;
    let base = tot.get(`${p.id}|${CLOSE_MONTH}`) ?? 0;
    for (const m of FC) {
      // Price change applies on top of volume growth: revenue = units x price.
      const units = (base * (1 + g)); base = units; newTot.set(`${p.id}|${m}`, units * (1 + pc));
    }
  }
  const before = FC.reduce((s, m) => s + PRODUCTS.reduce((a, p) => a + (tot.get(`${p.id}|${m}`) ?? 0), 0), 0);
  const after = FC.reduce((s, m) => s + PRODUCTS.reduce((a, p) => a + (newTot.get(`${p.id}|${m}`) ?? 0), 0), 0);
  const ytd = FY27.filter(m => m <= CLOSE_MONTH).reduce((s, m) => s + PRODUCTS.reduce((a, p) => a + (tot.get(`${p.id}|${m}`) ?? 0), 0), 0);
  const byProduct = PRODUCTS.map(p => ({ product: p.id, before: FC.reduce((s, m) => s + (tot.get(`${p.id}|${m}`) ?? 0), 0), after: FC.reduce((s, m) => s + (newTot.get(`${p.id}|${m}`) ?? 0), 0) }));
  let hostingDelta = 0;
  if (apply) {
    tx(() => {
      for (const c of cells) {
        if (!FC.includes(c.month)) continue;
        const k = `${c.product}|${c.month}`; const t = tot.get(k) ?? 0; if (!t) continue;
        const rev = (newTot.get(k) ?? 0) * (c.revenue / t);
        const price = c.price * (1 + (priceChg[c.product] ?? 0));
        run("UPDATE fact_revenue SET revenue = ?, units = ?, price = ? WHERE version = 'WF' AND month = ? AND product = ? AND segment = ? AND entity = ?", Math.round(rev), rev / price, price, c.month, c.product, c.segment, c.entity);
      }
      audit("Revenue", "Drivers applied", `FY27 product revenue ${after >= before ? "+" : "-"}$${(Math.abs(after - before) / 1e6).toFixed(1)}M (${PRODUCTS.map(p => `${p.label} ${((growth[p.id] ?? 0) * 100).toFixed(1)}%/mo`).join(", ")})`);
    });
    // Hosting rows planned as % of revenue follow the new consumption forecast.
    for (const r of all<{ cc: string; cat: string; param: number | null }>("SELECT cc, cat, param FROM opex_method WHERE version = 'WF' AND method = 'driver'")) {
      const { changes } = methodPreview(r.cc, r.cat, "driver", r.param);
      if (!changes.length) continue;
      tx(() => { for (const c of changes) run("UPDATE fact_opex SET amount = ? WHERE version = 'WF' AND month = ? AND cc = ? AND cat = ?", c.after, c.month, c.cc, c.cat); });
      hostingDelta += changes.reduce((s, c) => s + c.after - c.before, 0);
    }
    if (hostingDelta) audit("OpEx", "Driver recalculation", `Hosting rows on % of revenue moved ${hostingDelta >= 0 ? "+" : "-"}$${(Math.abs(hostingDelta) / 1e6).toFixed(1)}M with the revenue forecast`);
  }
  return { before: before + ytd, after: after + ytd, byProduct: byProduct.map(b => ({ ...b, label: label.product(b.product) })), hostingDelta };
}

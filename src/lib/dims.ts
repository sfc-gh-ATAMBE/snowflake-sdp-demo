// Shared dimension model for the Snowflake FP&A demo (client + server).
// Everything here is synthetic except where data/SOURCES.md says otherwise.
// No people, persona names or role titles are modeled anywhere.

export type FunctionId = "COR" | "SM" | "RD" | "GA";

export const FUNCTIONS: { id: FunctionId; label: string }[] = [
  { id: "COR", label: "Cost of Revenue" },
  { id: "SM", label: "Sales & Marketing" },
  { id: "RD", label: "Research & Development" },
  { id: "GA", label: "General & Administrative" },
];

export const ENTITIES = [
  { id: "US01", label: "Snowflake Inc. (US)", revShare: 0.78 },
  { id: "UK01", label: "Snowflake UK Ltd", revShare: 0.08 },
  { id: "NL01", label: "Snowflake Netherlands BV", revShare: 0.07 },
  { id: "AU01", label: "Snowflake Australia Pty", revShare: 0.04 },
  { id: "JP01", label: "Snowflake Japan KK", revShare: 0.03 },
] as const;

// BvA departments roll up to anonymous leader groups (no names, no titles).
export const DEPARTMENTS = [
  { id: "CLD", label: "Cloud Infrastructure", fn: "COR" as FunctionId, group: "Org A" },
  { id: "SUP", label: "Customer Support", fn: "COR" as FunctionId, group: "Org A" },
  { id: "PSV", label: "Professional Services", fn: "COR" as FunctionId, group: "Org A" },
  { id: "FSL", label: "Field Sales", fn: "SM" as FunctionId, group: "Org B" },
  { id: "SEN", label: "Sales Engineering", fn: "SM" as FunctionId, group: "Org B" },
  { id: "CSM", label: "Customer Success", fn: "SM" as FunctionId, group: "Org B" },
  { id: "MKT", label: "Marketing", fn: "SM" as FunctionId, group: "Org C" },
  { id: "PAR", label: "Partners & Alliances", fn: "SM" as FunctionId, group: "Org C" },
  { id: "ENG", label: "Core Platform Engineering", fn: "RD" as FunctionId, group: "Org D" },
  { id: "AIE", label: "AI & ML Engineering", fn: "RD" as FunctionId, group: "Org D" },
  { id: "EIN", label: "Engineering Infrastructure", fn: "RD" as FunctionId, group: "Org D" },
  { id: "PRD", label: "Product Management", fn: "RD" as FunctionId, group: "Org E" },
  { id: "FIN", label: "Finance", fn: "GA" as FunctionId, group: "Org F" },
  { id: "LGL", label: "Legal", fn: "GA" as FunctionId, group: "Org F" },
  { id: "PPL", label: "People", fn: "GA" as FunctionId, group: "Org F" },
  { id: "ITS", label: "IT & Security", fn: "GA" as FunctionId, group: "Org F" },
];

// [code, name, dept, entity, weight within dept]
export const COST_CENTERS: { id: string; label: string; dept: string; entity: string; w: number }[] = [
  ["1100", "Hosting - Americas Regions", "CLD", "US01", 0.46],
  ["1110", "Hosting - EMEA Regions", "CLD", "NL01", 0.22],
  ["1120", "Hosting - APJ Regions", "CLD", "AU01", 0.12],
  ["1130", "Platform Operations", "CLD", "US01", 0.20],
  ["1200", "Support - Americas", "SUP", "US01", 0.6],
  ["1210", "Support - International", "SUP", "UK01", 0.4],
  ["1300", "Delivery Services", "PSV", "US01", 0.7],
  ["1310", "Training & Education", "PSV", "UK01", 0.3],
  ["2100", "Sales - North America", "FSL", "US01", 0.52],
  ["2110", "Sales - EMEA", "FSL", "UK01", 0.22],
  ["2120", "Sales - APJ", "FSL", "JP01", 0.11],
  ["2130", "Sales - Public Sector", "FSL", "US01", 0.15],
  ["2200", "Solutions Engineering - Americas", "SEN", "US01", 0.65],
  ["2210", "Solutions Engineering - International", "SEN", "UK01", 0.35],
  ["2300", "Customer Success - Global", "CSM", "US01", 1.0],
  ["2400", "Brand & Demand Generation", "MKT", "US01", 0.45],
  ["2410", "Events & Summit", "MKT", "US01", 0.35],
  ["2420", "Field Marketing - International", "MKT", "NL01", 0.20],
  ["2500", "Partner Programs", "PAR", "US01", 1.0],
  ["4100", "Query Engine", "ENG", "US01", 0.34],
  ["4110", "Storage & Data Lake", "ENG", "US01", 0.26],
  ["4120", "Developer Platform", "ENG", "NL01", 0.22],
  ["4130", "Engineering - Poland Hub", "ENG", "NL01", 0.18],
  ["4200", "AI Platform", "AIE", "US01", 0.55],
  ["4210", "AI Research & Models", "AIE", "US01", 0.30],
  ["4220", "AI Compute (GPU)", "AIE", "US01", 0.15],
  ["4300", "Dev Infrastructure & CI", "EIN", "US01", 0.6],
  ["4310", "Security Engineering", "EIN", "US01", 0.4],
  ["4400", "Product Management", "PRD", "US01", 0.7],
  ["4410", "Design & Research", "PRD", "US01", 0.3],
  ["5100", "Accounting & Controllership", "FIN", "US01", 0.45],
  ["5110", "FP&A", "FIN", "US01", 0.30],
  ["5120", "Tax & Treasury", "FIN", "US01", 0.25],
  ["5200", "Legal & Compliance", "LGL", "US01", 1.0],
  ["5300", "People Operations", "PPL", "US01", 0.6],
  ["5310", "Talent Acquisition", "PPL", "US01", 0.4],
  ["5400", "Corporate IT", "ITS", "US01", 0.6],
  ["5410", "Information Security", "ITS", "US01", 0.4],
].map(([id, label, dept, entity, w]) => ({ id: id as string, label: label as string, dept: dept as string, entity: entity as string, w: w as number }));

export type CategoryKind = "HC" | "NONHC";
export const CATEGORIES: { id: string; gl: string; label: string; kind: CategoryKind }[] = [
  { id: "SAL", gl: "6100", label: "Salaries & Wages", kind: "HC" },
  { id: "BEN", gl: "6110", label: "Benefits & Payroll Tax", kind: "HC" },
  { id: "SBC", gl: "6120", label: "Stock-Based Compensation", kind: "HC" },
  { id: "COM", gl: "6130", label: "Sales Commissions", kind: "HC" },
  { id: "HST", gl: "6200", label: "Cloud Hosting", kind: "NONHC" },
  { id: "SWS", gl: "6210", label: "Software & SaaS", kind: "NONHC" },
  { id: "CON", gl: "6300", label: "Contractors & Outsourcing", kind: "NONHC" },
  { id: "TNE", gl: "6400", label: "Travel & Entertainment", kind: "NONHC" },
  { id: "MKP", gl: "6500", label: "Marketing Programs", kind: "NONHC" },
  { id: "EVT", gl: "6510", label: "Events", kind: "NONHC" },
  { id: "PFE", gl: "6600", label: "Professional Fees", kind: "NONHC" },
  { id: "FAC", gl: "6700", label: "Facilities & Rent", kind: "NONHC" },
  { id: "REC", gl: "6800", label: "Recruiting", kind: "NONHC" },
  { id: "DNA", gl: "6900", label: "Depreciation & Amortization", kind: "NONHC" },
  { id: "OTH", gl: "6950", label: "Other Operating", kind: "NONHC" },
];

export const PRODUCTS = [
  { id: "CMP", label: "Compute", unit: "credits" },
  { id: "STO", label: "Storage", unit: "TB-months" },
  { id: "DTX", label: "Data Transfer", unit: "TB" },
  { id: "AIS", label: "AI Services", unit: "credits" },
];

export const SEGMENTS = [
  { id: "GSA", label: "Global & Strategic", share: 0.36 },
  { id: "ENT", label: "Enterprise", share: 0.39 },
  { id: "COM", label: "Commercial", share: 0.15 },
  { id: "PUB", label: "Public Sector", share: 0.10 },
];

export type VersionKind = "actual" | "plan" | "forecast" | "working";
export const VERSIONS: { id: string; label: string; kind: VersionKind; fy: number; lastActual?: string }[] = [
  { id: "ACT", label: "Actuals (Workday)", kind: "actual", fy: 0 },
  { id: "PLAN_FY26", label: "FY26 Plan", kind: "plan", fy: 26 },
  { id: "PLAN_FY27", label: "FY27 Plan", kind: "plan", fy: 27 },
  { id: "FC_MAY26", label: "May Forecast (locked)", kind: "forecast", fy: 27, lastActual: "2026-04" },
  { id: "FC_JUN26", label: "Jun Forecast (locked)", kind: "forecast", fy: 27, lastActual: "2026-05" },
  { id: "FC_JUL26", label: "Jul Forecast (locked)", kind: "forecast", fy: 27, lastActual: "2026-06" },
  { id: "FC_AUG26", label: "Aug Forecast (locked)", kind: "forecast", fy: 27, lastActual: "2026-07" }, // created by Workflow lock
  { id: "WF", label: "Working Forecast (Aug cycle)", kind: "working", fy: 27, lastActual: "2026-07" },
];

// Demo "today": July close is in progress; Q3 FY27 is not yet public.
export const CLOSE_MONTH = "2026-07";
export const FIRST_MONTH = "2024-02"; // FY25 start

export function fyOf(month: string): number {
  const [y, m] = month.split("-").map(Number);
  return (m >= 2 ? y + 1 : y) - 2000;
}
export function fyMonths(fy: number): string[] {
  const y = 2000 + fy - 1;
  const out: string[] = [];
  for (let i = 0; i < 12; i++) {
    const m = ((1 + i) % 12) + 1; // Feb..Jan
    const yr = i === 11 ? y + 1 : y;
    out.push(`${yr}-${String(m).padStart(2, "0")}`);
  }
  return out;
}
export function quarterOf(month: string): number {
  return Math.floor(fyMonths(fyOf(month)).indexOf(month) / 3) + 1;
}
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  const t = y * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
}
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function monthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return `${MON[m - 1]} '${String(y).slice(2)}`;
}
export function monthsBetween(a: string, b: string): string[] {
  const out: string[] = [];
  for (let m = a; m <= b; m = addMonths(m, 1)) out.push(m);
  return out;
}

export const deptOf = (cc: string) => COST_CENTERS.find(c => c.id === cc)?.dept ?? "";
export const fnOfDept = (d: string) => DEPARTMENTS.find(x => x.id === d)?.fn ?? "GA";
export const label = {
  dept: (id: string) => DEPARTMENTS.find(d => d.id === id)?.label ?? id,
  cc: (id: string) => { const c = COST_CENTERS.find(x => x.id === id); return c ? `${c.id} ${c.label}` : id; },
  cat: (id: string) => CATEGORIES.find(c => c.id === id)?.label ?? id,
  product: (id: string) => PRODUCTS.find(p => p.id === id)?.label ?? id,
  segment: (id: string) => SEGMENTS.find(s => s.id === id)?.label ?? id,
  entity: (id: string) => ENTITIES.find(e => e.id === id)?.label ?? id,
  version: (id: string) => VERSIONS.find(v => v.id === id)?.label ?? id,
  fn: (id: string) => FUNCTIONS.find(f => f.id === id)?.label ?? id,
};

// View scope replaces persona switching: what slice of the org the user sees.
export type Scope = { kind: "all" } | { kind: "dept"; id: string } | { kind: "cc"; id: string };
export function scopeToParam(s: Scope): string { return s.kind === "all" ? "all" : `${s.kind}:${s.id}`; }
export function parseScope(p: string | null | undefined): Scope {
  if (!p || p === "all") return { kind: "all" };
  const [k, id] = p.split(":");
  if ((k === "dept" && DEPARTMENTS.some(d => d.id === id)) || (k === "cc" && COST_CENTERS.some(c => c.id === id))) return { kind: k, id } as Scope;
  return { kind: "all" };
}
export function ccsInScope(s: Scope): string[] {
  if (s.kind === "all") return COST_CENTERS.map(c => c.id);
  if (s.kind === "dept") return COST_CENTERS.filter(c => c.dept === s.id).map(c => c.id);
  return [s.id];
}

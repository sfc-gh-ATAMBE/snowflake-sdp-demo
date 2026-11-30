// Local data store: embedded SQLite (node:sqlite), auto-seeded on first use.
// This replaces the template's Snowflake connection for the local demo.
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { seed } from "./seed.ts";

const DB_PATH = process.env.SDP_DB_PATH || path.join(process.cwd(), "data", "sdp.db");
const g = globalThis as unknown as { __sdpDb?: DatabaseSync };

export function db(): DatabaseSync {
  if (g.__sdpDb) return g.__sdpDb;
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const d = new DatabaseSync(DB_PATH);
  const seeded = d.prepare("SELECT name FROM sqlite_master WHERE name = 'meta'").get();
  if (!seeded) seed(d);
  g.__sdpDb = d;
  return d;
}

export function resetDb() {
  const d = db();
  seed(d);
}

type Param = string | number | null;
export function all<T = Record<string, unknown>>(sql: string, ...params: Param[]): T[] {
  return db().prepare(sql).all(...params) as T[];
}
export function one<T = Record<string, unknown>>(sql: string, ...params: Param[]): T | undefined {
  return db().prepare(sql).get(...params) as T | undefined;
}
export function run(sql: string, ...params: Param[]) {
  return db().prepare(sql).run(...params);
}
export function tx<T>(fn: () => T): T {
  const d = db();
  d.exec("BEGIN");
  try { const r = fn(); d.exec("COMMIT"); return r; } catch (e) { d.exec("ROLLBACK"); throw e; }
}
export function audit(module: string, action: string, detail: string) {
  run("INSERT INTO audit (ts, module, action, detail) VALUES (?,?,?,?)", new Date().toISOString(), module, action, detail);
}
export const placeholders = (n: number) => Array(n).fill("?").join(",");

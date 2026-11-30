// Snowflake connection for SPCS — uses snowflake-sdk with session token
// In SPCS: token at /snowflake/session/token authenticates via internal service mesh
// The SDK connects through the internal network (unlike REST API which needs external access)

import snowflake from "snowflake-sdk";
import * as fs from "fs";

const DATABASE = process.env.SNOWFLAKE_DATABASE || "{{DB_NAME}}";
// SPCS sets SNOWFLAKE_SCHEMA to APP (where service lives) — we always want FACTS for data
const SCHEMA = "FACTS";
const WAREHOUSE = process.env.SNOWFLAKE_WAREHOUSE || "SNOWPLAN_QUERY_WH";
const TOKEN_PATH = "/snowflake/session/token";

snowflake.configure({ ocspFailOpen: true, logLevel: "WARN" });

let _conn: snowflake.Connection | null = null;
let _connReady = false;

function getToken(): string {
  try {
    if (fs.existsSync(TOKEN_PATH)) {
      return fs.readFileSync(TOKEN_PATH, "utf-8").trim();
    }
  } catch {}
  return "";
}

// After an authentication failure, stop contacting Snowflake for a while:
// repeated bad logins (one per API request) lock the user account.
const AUTH_BACKOFF_MS = 10 * 60 * 1000;
let _authFailedUntil = 0;

function isAuthError(err: any): boolean {
  const msg = String(err?.message || "");
  return /incorrect username or password|temporarily locked|authenticat|jwt|invalid.*token/i.test(msg);
}

function ensureConnection(): Promise<snowflake.Connection> {
  if (_conn && _connReady) return Promise.resolve(_conn);
  if (Date.now() < _authFailedUntil) {
    return Promise.reject(new Error("Snowflake auth failed recently — skipping connection attempt"));
  }

  return new Promise((resolve, reject) => {
    const token = getToken();
    const opts: any = {
      database: DATABASE,
      schema: SCHEMA,
      warehouse: WAREHOUSE,
    };

    if (token) {
      opts.authenticator = "OAUTH";
      opts.token = token;
      opts.account = process.env.SNOWFLAKE_ACCOUNT || "sfseeurope-mdeprez_aws_eucentral1";
      opts.host = process.env.SNOWFLAKE_HOST || "sfseeurope-mdeprez-aws-eucentral1.snowflakecomputing.com";
      console.log(`[SF] Connecting with OAUTH token, host=${opts.host}, account=${opts.account}`);
    } else {
      opts.account = process.env.SNOWFLAKE_ACCOUNT || "sfseeurope-mdeprez_aws_eucentral1";
      opts.username = process.env.SNOWFLAKE_USER || "MDEPREZ";
      if (process.env.SNOWFLAKE_PRIVATE_KEY_PATH) {
        opts.authenticator = "SNOWFLAKE_JWT";
        opts.privateKeyPath = process.env.SNOWFLAKE_PRIVATE_KEY_PATH;
        if (process.env.SNOWFLAKE_PRIVATE_KEY_PASS) opts.privateKeyPass = process.env.SNOWFLAKE_PRIVATE_KEY_PASS;
        console.log("[SF] Connecting with key pair (no token found)");
      } else if (process.env.SNOWFLAKE_PASSWORD) {
        opts.password = process.env.SNOWFLAKE_PASSWORD;
        console.log("[SF] Connecting with password (no token found)");
      } else {
        // No credentials at all: never attempt a login (an empty-password
        // attempt per request is what locks the account). Callers fall back.
        reject(new Error("No Snowflake credentials (token, key pair or password) configured"));
        return;
      }
    }

    _conn = snowflake.createConnection(opts);

    // Timeout if connect hangs (e.g. network unreachable)
    const timeout = setTimeout(() => {
      console.error("[SF] Connection timeout after 15s");
      _connReady = false;
      _conn = null;
      reject(new Error("Connection timeout"));
    }, 15000);

    _conn.connect((err) => {
      clearTimeout(timeout);
      if (err) {
        console.error("[SF] Connection error:", err.message);
        _connReady = false;
        _conn = null;
        if (isAuthError(err)) _authFailedUntil = Date.now() + AUTH_BACKOFF_MS;
        reject(err);
      } else {
        console.log("[SF] Connected successfully");
        _connReady = true;
        resolve(_conn!);
      }
    });
  });
}

export async function executeQuery<T = Record<string, any>>(
  sql: string,
  binds?: (string | number | null)[]
): Promise<T[]> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const conn = await ensureConnection();
      const result = await new Promise<T[]>((resolve, reject) => {
        const startMs = Date.now();
        conn.execute({
          sqlText: sql,
          binds: binds || [],
          complete: (err, stmt, rows) => {
            const elapsed = Date.now() - startMs;
            if (err) {
              console.error(`[SF] Query error (${elapsed}ms):`, err.message, sql.slice(0, 100));
              if (err.message?.includes("auth") || err.message?.includes("token") || err.message?.includes("terminated") || err.message?.includes("not open") || err.message?.includes("GONE")) {
                _connReady = false;
                _conn = null;
              }
              reject(err);
            } else {
              console.log(`[SF] Query OK (${elapsed}ms, ${(rows || []).length} rows):`, sql.slice(0, 80));
              resolve((rows || []) as T[]);
            }
          },
        });
      });
      return result;
    } catch (err: any) {
      console.error(`[SF] executeQuery attempt ${attempt} failed:`, err.message);
      _connReady = false;
      _conn = null;
      if (attempt === 0 && (err.message?.includes("terminated") || err.message?.includes("not open") || err.message?.includes("GONE"))) {
        console.log("[SF] Retrying with fresh connection...");
        continue;
      }
      return [];
    }
  }
  return [];
}

export async function mergePlanEntries(
  entries: {
    entry_id: string;
    version_id: number;
    module: string;
    account_code: string;
    dim_primary: string;
    dim_secondary: string;
    dim_tertiary: string;
    dim_quaternary: string;
    period: string;
    amount: number;
    input_method?: string;
  }[]
): Promise<number> {
  if (entries.length === 0) return 0;

  const valuesList = entries.map((e) =>
    `('${e.entry_id}', ${e.version_id}, '${e.module}', '${e.account_code}', '${e.dim_primary}', '${e.dim_secondary}', '${e.dim_tertiary}', '${e.dim_quaternary}', '${e.period}', ${e.amount}, '${e.input_method || "MANUAL"}')`
  ).join(",\n    ");

  const sql = `
    MERGE INTO ${DATABASE}.${SCHEMA}.FACT_PLAN_ENTRY t
    USING (
      SELECT column1 AS entry_id, column2 AS version_id, column3 AS module,
             column4 AS account_code, column5 AS dim_primary, column6 AS dim_secondary,
             column7 AS dim_tertiary, column8 AS dim_quaternary, column9 AS period, column10 AS amount,
             column11 AS input_method
      FROM VALUES
        ${valuesList}
    ) s
    ON t.entry_id = s.entry_id
    WHEN MATCHED THEN UPDATE SET
      amount = s.amount, input_method = s.input_method, updated_at = CURRENT_TIMESTAMP()
    WHEN NOT MATCHED THEN INSERT
      (entry_id, version_id, module, account_code, dim_primary, dim_secondary, dim_tertiary, dim_quaternary, period, amount, input_method, created_by, updated_at)
    VALUES
      (s.entry_id, s.version_id, s.module, s.account_code, s.dim_primary, s.dim_secondary, s.dim_tertiary, s.dim_quaternary, s.period, s.amount, s.input_method, CURRENT_USER(), CURRENT_TIMESTAMP())
  `;

  await executeQuery(sql);
  return entries.length;
}

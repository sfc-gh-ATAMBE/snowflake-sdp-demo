import { executeQuery } from "@/lib/snowflake";
import { ok, serverErr } from "@/lib/api-envelope";

export async function GET() {
  try {
    const rows = await executeQuery<any>(`
      SELECT calc_id, account_code, expression, depends_on, rationale
      FROM {{DB_NAME}}.PUBLIC.DIM_CALC_DEFINITION
      WHERE is_active = TRUE
      ORDER BY account_code
    `);
    const formulas = (rows || []).map((r: any) => ({
      calcId: r.CALC_ID,
      accountCode: r.ACCOUNT_CODE,
      expression: r.EXPRESSION,
      dependsOn: r.DEPENDS_ON,
      rationale: r.RATIONALE,
    }));
    return ok(formulas);
  } catch (e) {
    return serverErr(e);
  }
}

import { NextRequest } from "next/server";
import { executeQuery } from "@/lib/snowflake";
import { ok, serverErr } from "@/lib/api-envelope";

export async function GET() {
  try {
    const rows = await executeQuery<any>(
      `SELECT c.chain_id, c.chain_name, c.entity_id, c.module_id, c.is_active,
              (SELECT COUNT(*) FROM {{DB_NAME}}.PUBLIC.DIM_APPROVAL_STEP s WHERE s.chain_id = c.chain_id) AS step_count
       FROM {{DB_NAME}}.PUBLIC.DIM_APPROVAL_CHAIN c ORDER BY c.chain_name`
    );
    return ok((rows || []).map((r: any) => ({
      chainId: r.CHAIN_ID, chainName: r.CHAIN_NAME, entityId: r.ENTITY_ID,
      moduleId: r.MODULE_ID, isActive: r.IS_ACTIVE, stepCount: r.STEP_COUNT,
    })));
  } catch (e) { return serverErr(e); }
}

export async function POST(req: NextRequest) {
  try {
    const { chainName, entityId, moduleId, steps } = await req.json();
    const chainId = 'CHAIN_' + Date.now();
    await executeQuery<any>(
      `INSERT INTO {{DB_NAME}}.PUBLIC.DIM_APPROVAL_CHAIN (chain_id, chain_name, entity_id, module_id)
       VALUES ('${chainId}', '${(chainName || "").replace(/'/g, "''")}', ${entityId ? `'${entityId}'` : "NULL"}, ${moduleId ? `'${moduleId}'` : "NULL"})`
    );
    if (steps && Array.isArray(steps)) {
      for (let i = 0; i < steps.length; i++) {
        const s = steps[i];
        const stepId = `${chainId}_STEP_${i + 1}`;
        await executeQuery<any>(
          `INSERT INTO {{DB_NAME}}.PUBLIC.DIM_APPROVAL_STEP (step_id, chain_id, step_order, step_name, approver_type, approver_id, dynamic_rule, required_count)
           VALUES ('${stepId}', '${chainId}', ${i + 1}, '${(s.stepName || "").replace(/'/g, "''")}', '${s.approverType || "USER"}', ${s.approverId ? `'${s.approverId}'` : "NULL"}, ${s.dynamicRule ? `'${s.dynamicRule.replace(/'/g, "''")}'` : "NULL"}, ${s.requiredCount || 1})`
        );
      }
    }
    return ok({ chainId, action: "created" });
  } catch (e) { return serverErr(e); }
}

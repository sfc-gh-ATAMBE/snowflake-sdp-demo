import { NextResponse } from "next/server";
import { executeQuery } from "@/lib/snowflake";

// POST /api/admin/demo-reset — truncate and re-seed plan data + GL actuals
export async function POST() {
  try {
    // Step 1: Truncate existing data
    await executeQuery("TRUNCATE TABLE {{DB_NAME}}.PUBLIC.FACT_PLAN_ENTRY");
    await executeQuery("TRUNCATE TABLE {{DB_NAME}}.PUBLIC.FACT_GL_ACTUALS");

    // Step 2: Re-seed FACT_PLAN_ENTRY using plan account codes from DIM_ACCOUNT
    await executeQuery(`
      INSERT INTO {{DB_NAME}}.PUBLIC.FACT_PLAN_ENTRY
        (entry_id, version_id, module, account_code, dim_primary, dim_secondary, dim_tertiary, period, amount, input_method, created_by, updated_at)
      SELECT
        'pe-' || ROW_NUMBER() OVER (ORDER BY v.version_id, a.account_code, e.member_code, b.member_code, t.member_code, p.period),
        v.version_id,
        CASE WHEN a.statement_section IN ('Revenue','COGS') THEN 'revenue'
             WHEN a.statement_section = 'OpEx' THEN 'opex'
             WHEN a.account_code = 'da' THEN 'capex'
             ELSE 'pnl' END,
        a.account_code,
        e.member_code, b.member_code, t.member_code,
        p.period,
        ROUND(
          CASE 
            WHEN a.account_code = 'rev-gross' THEN 280e6 WHEN a.account_code = 'rev-ded' THEN -28e6
            WHEN a.account_code = 'cogs-mat' THEN -55e6 WHEN a.account_code = 'cogs-lab' THEN -18e6 WHEN a.account_code = 'cogs-oh' THEN -22e6
            WHEN a.account_code = 'opex-sm' THEN -42e6 WHEN a.account_code = 'opex-rd' THEN -8e6 WHEN a.account_code = 'opex-ga' THEN -20e6
            WHEN a.account_code = 'da' THEN -15e6
            WHEN a.account_code = 'nonop-ii' THEN 2e6 WHEN a.account_code = 'nonop-ie' THEN -8e6 WHEN a.account_code = 'nonop-oth' THEN -1e6
            WHEN a.account_code = 'tax' THEN -22e6
            ELSE 0
          END
          -- Entity weight: uses ROW_NUMBER position since member_codes vary per customer
          * CASE ROW_NUMBER() OVER (PARTITION BY e.dimension_name ORDER BY e.sort_order)
              WHEN 1 THEN 0.30 WHEN 2 THEN 0.25 WHEN 3 THEN 0.20
              WHEN 4 THEN 0.10 WHEN 5 THEN 0.08 WHEN 6 THEN 0.07
            END
          -- BU weight
          * CASE ROW_NUMBER() OVER (PARTITION BY b.dimension_name ORDER BY b.sort_order)
              WHEN 1 THEN 0.27 WHEN 2 THEN 0.20 WHEN 3 THEN 0.18
              WHEN 4 THEN 0.14 WHEN 5 THEN 0.13 WHEN 6 THEN 0.08
            END
          -- Category weight
          * CASE ROW_NUMBER() OVER (PARTITION BY t.dimension_name ORDER BY t.sort_order)
              WHEN 1 THEN 0.28 WHEN 2 THEN 0.22 WHEN 3 THEN 0.18
              WHEN 4 THEN 0.14 WHEN 5 THEN 0.10 WHEN 6 THEN 0.08
            END
          * CASE v.version_id WHEN 1 THEN 1.00 WHEN 2 THEN 1.040 WHEN 3 THEN 1.052 WHEN 4 THEN 1.036 END
          * CASE RIGHT(p.period, 2) 
              WHEN '01' THEN 0.92 WHEN '02' THEN 0.88 WHEN '03' THEN 0.95 WHEN '04' THEN 0.98
              WHEN '05' THEN 1.02 WHEN '06' THEN 1.05 WHEN '07' THEN 1.03 WHEN '08' THEN 1.00
              WHEN '09' THEN 1.02 WHEN '10' THEN 1.05 WHEN '11' THEN 1.10 WHEN '12' THEN 1.22
            END
        , 2),
        'SEED', 'SYSTEM', CURRENT_TIMESTAMP()
      FROM {{DB_NAME}}.PUBLIC.FACT_PLAN_VERSION v
      CROSS JOIN {{DB_NAME}}.PUBLIC.DIM_ACCOUNT a
      CROSS JOIN {{DB_NAME}}.PUBLIC.DIM_DIMENSION_MEMBER e
      CROSS JOIN {{DB_NAME}}.PUBLIC.DIM_DIMENSION_MEMBER b
      CROSS JOIN {{DB_NAME}}.PUBLIC.DIM_DIMENSION_MEMBER t
      CROSS JOIN (
        SELECT '2026-01' AS period UNION ALL SELECT '2026-02' UNION ALL SELECT '2026-03' UNION ALL
        SELECT '2026-04' UNION ALL SELECT '2026-05' UNION ALL SELECT '2026-06' UNION ALL
        SELECT '2026-07' UNION ALL SELECT '2026-08' UNION ALL SELECT '2026-09' UNION ALL
        SELECT '2026-10' UNION ALL SELECT '2026-11' UNION ALL SELECT '2026-12'
      ) p
      WHERE a.is_leaf = TRUE
        AND e.dimension_name = 'dim_primary'
        AND b.dimension_name = 'dim_secondary'
        AND t.dimension_name = 'dim_tertiary'
    `);

    // Step 3: Re-seed GL actuals (Jan-Aug 2026) using 4-digit GL codes matching MAP_GL_TO_PLAN
    await executeQuery(`
      INSERT INTO {{DB_NAME}}.PUBLIC.FACT_GL_ACTUALS
        (gl_entry_id, gl_account_code, dim_primary, dim_secondary, dim_tertiary, period, amount, currency, fiscal_year, fiscal_period, source_system, loaded_at)
      WITH base_amounts AS (
        SELECT '4000' AS gl_code, 160.0e6 AS base_amt UNION ALL SELECT '4010', 80.0e6 UNION ALL SELECT '4020', 40.0e6 UNION ALL
        SELECT '4100', -28.0e6 UNION ALL SELECT '5000', -30.0e6 UNION ALL SELECT '5010', -15.0e6 UNION ALL SELECT '5020', -10.0e6 UNION ALL
        SELECT '5100', -12.0e6 UNION ALL SELECT '5110', -6.0e6 UNION ALL SELECT '5200', -14.0e6 UNION ALL SELECT '5210', -8.0e6 UNION ALL
        SELECT '6000', -25.0e6 UNION ALL SELECT '6010', -10.0e6 UNION ALL SELECT '6020', -7.0e6 UNION ALL
        SELECT '6100', -5.0e6 UNION ALL SELECT '6110', -3.0e6 UNION ALL SELECT '6200', -12.0e6 UNION ALL SELECT '6210', -8.0e6 UNION ALL
        SELECT '7000', -15.0e6 UNION ALL SELECT '8000', 2.0e6 UNION ALL SELECT '8100', -8.0e6 UNION ALL SELECT '8200', -1.0e6
      )
      SELECT
        'gl-' || ROW_NUMBER() OVER (ORDER BY ba.gl_code, e.member_code, b.member_code, t.member_code, p.period),
        ba.gl_code, e.member_code, b.member_code, t.member_code, p.period,
        ROUND(ba.base_amt
          * CASE ROW_NUMBER() OVER (PARTITION BY e.dimension_name ORDER BY e.sort_order)
              WHEN 1 THEN 0.30 WHEN 2 THEN 0.25 WHEN 3 THEN 0.20
              WHEN 4 THEN 0.10 WHEN 5 THEN 0.08 WHEN 6 THEN 0.07
            END
          * CASE ROW_NUMBER() OVER (PARTITION BY b.dimension_name ORDER BY b.sort_order)
              WHEN 1 THEN 0.27 WHEN 2 THEN 0.20 WHEN 3 THEN 0.18
              WHEN 4 THEN 0.14 WHEN 5 THEN 0.13 WHEN 6 THEN 0.08
            END
          * CASE ROW_NUMBER() OVER (PARTITION BY t.dimension_name ORDER BY t.sort_order)
              WHEN 1 THEN 0.28 WHEN 2 THEN 0.22 WHEN 3 THEN 0.18
              WHEN 4 THEN 0.14 WHEN 5 THEN 0.10 WHEN 6 THEN 0.08
            END
          * CASE RIGHT(p.period, 2) WHEN '01' THEN 0.92 WHEN '02' THEN 0.88 WHEN '03' THEN 0.95 WHEN '04' THEN 0.98
              WHEN '05' THEN 1.02 WHEN '06' THEN 1.05 WHEN '07' THEN 1.03 WHEN '08' THEN 1.00 END
          * (1 + (ABS(HASH(ba.gl_code || e.member_code || b.member_code || t.member_code || p.period)) % 8 - 4) / 100.0)
        , 2),
        '{{CURRENCY_CODE}} ', 2026, RIGHT(p.period, 2)::INT, 'SAP S/4HANA', CURRENT_TIMESTAMP()
      FROM base_amounts ba
      CROSS JOIN {{DB_NAME}}.PUBLIC.DIM_DIMENSION_MEMBER e
      CROSS JOIN {{DB_NAME}}.PUBLIC.DIM_DIMENSION_MEMBER b
      CROSS JOIN {{DB_NAME}}.PUBLIC.DIM_DIMENSION_MEMBER t
      CROSS JOIN (SELECT '2026-01' AS period UNION ALL SELECT '2026-02' UNION ALL SELECT '2026-03' UNION ALL SELECT '2026-04' UNION ALL SELECT '2026-05' UNION ALL SELECT '2026-06' UNION ALL SELECT '2026-07' UNION ALL SELECT '2026-08') p
      WHERE e.dimension_name = 'dim_primary' AND b.dimension_name = 'dim_secondary' AND t.dimension_name = 'dim_tertiary'
    `);

    return NextResponse.json({ status: "ok", data: { message: "Demo data reset complete. Plan entries and GL actuals re-seeded." } });
  } catch (err: any) {
    return NextResponse.json({ status: "error", message: err.message }, { status: 500 });
  }
}

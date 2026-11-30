-- ═══════════════════════════════════════════════════════════════
-- Calc-Definition Seed — GENERATED PER CUSTOMER, do not hand-edit
-- Phase 5: python3 tools/gen_calc_seed.py src/lib/industry-config-<industry>.ts {{DB_NAME}} db/02_calc_seed.sql
-- Builds DIM_CALC_DEFINITION from the IndustryConfig COA (group accounts -> SUM(children),
-- subtractive P&L lines with explicit minus, ratio KPIs -> a / b * 100).
-- The previous hand-written seed targeted FDF_MERIDIAN.FACTS with numeric codes and never
-- matched the slug COA, leaving the Calculation Maintenance page on mock data.
-- ═══════════════════════════════════════════════════════════════
SELECT 'Run tools/gen_calc_seed.py to generate this file' AS todo;

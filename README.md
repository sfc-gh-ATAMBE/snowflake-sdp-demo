# SDP - Snowflake Finance (local demo)

A local, self-contained Snowflake Decision Platform (SDP) demo for Snowflake's own FP&A team. It was
built from the SDP Configurator 5.0 app template and modeled on the Workday Adaptive Planning workflows the
finance team uses today. It needs no Snowflake account, Docker or `snow` CLI. Data lives in an embedded
SQLite file (`data/sdp.db`) that is created on first start.

The top line ties to Snowflake's public filings: quarterly product revenue, FY25-FY26 GAAP opex by function,
FY27 guidance and headcount. Everything below that is synthetic. The app shows no people's names or role
titles. See `data/SOURCES.md`.

## Run

```bash
npm install        # first time only
npm run dev        # http://localhost:8000
```

- `npm run seed` regenerates `data/sdp.db` and checks the synthetic detail against the public figures. Stop
  the dev server first, or use **Admin > Dimensions & Data > Reset demo data** while it runs.
- `npm run build && npm start` runs the production build.
- Requires Node 22 or later (uses the built-in `node:sqlite`).

## Modules and the Adaptive workflows they cover

| Module | Workflow in Adaptive today | What the demo shows |
|---|---|---|
| Executive Dashboard | CFO reporting off the locked forecast | FY27 working forecast vs plan, YTD growth, margins, headcount, top July variances, cycle status |
| Revenue (Consumption) | Consumption forecast runs outside Adaptive | Units x price by product/segment/entity, July price/volume bridge, statistical baseline, monthly growth drivers. Hosting rows set as % of revenue follow automatically |
| OpEx Planning | Vendor sheet; cost center x line-item forecasting | Grid with actuals locked and Aug-Jan open, cell edits, run-rate/trend/% of revenue methods, chat edits with preview ("set contractors in 4120 to 1.5M per month from Sep") |
| Headcount Studio | Personal sheet; Headcount Studio being built | Roster (no names) + open reqs. The system proposes attrition and start-lag assumptions from history, the user approves/edits/rejects, adds reqs by chat ("add IC4 in 4110 starting Nov 15"), then applies to the forecast |
| Scenarios | Versions and what-ifs | Levers (consumption, AI growth, hiring pace, cloud unit cost, marketing) on the working forecast, plus side-by-side version comparison |
| Budget vs Actual | Monthly BvA commentary (previously in Excel + screenshots) | Workday actuals vs the locked forecast at any hierarchy. Rule-based driver explanation (top drivers to 75%, offsets, GL and req evidence), accept/edit/reject, thumbs, JE drill-down, forecast-vs-forecast, saved team views, exportable review pack |
| Ask Cortex Analyst | Ad hoc questions to FP&A | Natural-language questions answered with live SQL (shown). Local mode uses a curated query library |
| Workflow & Versions | Monthly locked forecast | Department submit/approve/return, lock to a stored version, reopen next cycle, activity log, view-scope row-level visibility |
| Financial Statements | P&L only (BS/CF out of scope in Adaptive) | GAAP P&L by quarter for any version vs any comparison |

## Demo script (about 15 minutes, monthly close storyline)

The story is that the July close is in progress, the July Forecast is locked, and the August working forecast
is open.

1. **Executive Dashboard.** FY27 product revenue is tracking $6.07B against a $5.66B plan, which matches the
   public guidance path. Point out the July variance table: GPU hosting is over, Summit is under, hiring
   has slipped.
2. **Budget vs Actual.** On Actual vs Jul Fcst for July, click the diamond on *Marketing*. The draft
   attributes 83% of the variance to the Summit invoice timing and cites the GL entry. Accept it. Then click
   *AI & ML Engineering*: GPU reserved capacity is run-rate and is carried into the forecast. Switch the view
   to *Sales finance by entity* to show per-team layouts, then open **Review pack** and export it. This
   replaces commentary in Excel and screenshots.
3. **Headcount Studio.** Field Sales has 23 slipped reqs. Approve the proposed one-month start lag and the
   14% attrition. Type `add IC4 in 4110 starting Nov 15`, preview, then confirm. Apply to the working
   forecast and watch the pending impact go to zero.
4. **OpEx Planning.** Type `set contractors in 4120 to 1.5M per month from Sep`, preview the cell-level
   diff, then apply. Change a row's method to *Run-rate* and show the actual months staying locked.
5. **Revenue.** Click the baseline growth for AI Services, preview, then apply. The FY27 forecast updates,
   and hosting cost centers planned as % of revenue move with it.
6. **Scenarios.** Load *AI upside*, then drag hiring pace to 80%. Compare May, Jul and Working forecasts
   side by side.
7. **Ask Cortex Analyst.** Ask "Which open reqs have slipped?" and "What is cloud hosting cost as a % of
   product revenue?", and show the SQL.
8. **Workflow.** Submit and approve two departments, try to lock (it lists the unapproved departments), then
   lock anyway. The Aug Forecast becomes a stored version that BvA and statements can read immediately.
   Show that OpEx edits are now blocked. Reopen for the next cycle.
9. **View scope** (sidebar). Switch to a single department to show row-level visibility in OpEx, Headcount
   and BvA.

Reset the data afterwards via **Admin > Dimensions & Data > Reset demo data**.

## Architecture

- `src/lib/dims.ts`: dimension model (entities, cost center hierarchy, categories, products, versions,
  fiscal calendar, view scope)
- `src/server/seed.ts`: deterministic seed. Public anchors, injected July variances with GL evidence,
  roster and reqs
- `src/server/db.ts`: SQLite store (`node:sqlite`), auto-seeded. This replaces the template's
  `snowflake.ts` for local use
- `src/server/{opex,headcount,revenue,scenarios,bva,workflow,analyst}.ts`: module logic. All writes use
  bound parameters and are guarded by view scope, approval status and version lock
- `src/app/**`: Next.js pages and API routes. The design system (`globals.css`) and variance
  decomposition come from the SDP template

## Moving to a Snowflake account later

Replace `src/server/db.ts` with a Snowflake connection, port the DDL implied by `seed.ts`, and swap the
local pieces for Snowflake services: the analyst query library for Cortex Analyst on a semantic view, the
revenue baseline for `SNOWFLAKE.ML.FORECAST`, and the view scope for row access policies. Then deploy via
App Runtime as described in the SDP Configurator's `skill/template/08-deployment.md`.

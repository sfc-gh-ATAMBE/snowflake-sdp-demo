# Data sources

All data in this demo is synthetic **except** the top-line anchors below, which the seed
generator (`src/server/seed.ts`) ties to exactly. `npm run seed` re-generates the
database and re-runs these tie-out checks.

| Anchor | Value ($M unless noted) | Source |
|---|---|---|
| Product revenue FY25 by quarter | 789.6 / 829.3 / 900.3 / 943.3 (FY 3,462.4) | Snowflake Q2 FY26 investor presentation (Q1 FY25 derived as FY less Q2-Q4): https://s26.q4cdn.com/463892824/files/doc_financials/2026/q2/Q2-FY2026-Investor-Presentation_vF.pdf |
| Product revenue FY26 Q1, Q2 | 996.8 / 1,090.5 | Same presentation |
| Product revenue FY26 Q4; FY26 total | 1,226.6; 4,472.3 (revenue 4,683.9 less PS 211.6) | Q4 FY26 earnings release (8-K exhibit): https://www.sec.gov/Archives/edgar/data/1640147/000162828026011631/fy2026q4earnings.htm |
| Product revenue FY26 Q3 | 1,158.4 (derived: FY26 total less Q1, Q2, Q4) | Derived |
| Professional services revenue FY25, FY26 | 164.0, 211.6 | Q4 FY26 earnings release |
| GAAP cost of revenue, S&M, R&D, G&A FY25 | 1,214.7 / 1,672.1 / 1,783.4 / 412.3 | Q4 FY26 earnings release (prior-year column) |
| GAAP cost of revenue, S&M, R&D, G&A FY26 | 1,537.8 / 2,062.1 / 1,969.5 / 549.7 | Q4 FY26 earnings release |
| Product revenue FY27 Q1, Q2 | 1,330 / 1,490 (rounded, as stated in releases) | Q1 and Q2 FY27 earnings releases: https://www.sec.gov/Archives/edgar/data/1640147/000164014726000033/fy2027q2earnings.htm |
| FY27 product revenue guidance | 5,660 (Feb) / 5,840 (after Q1) / 6,070 (after Q2) | Q4 FY26 release; Q2 FY27 release |
| Headcount Jan 31 2025 / 2026 | 7,834 / 9,060 employees | Secondary aggregator citing 10-K filings (bullfincher.io); not verified against the 10-K text |

## How versions use the anchors

- **Actuals (Workday)**: FY25-FY26 and FY27 Feb-Jun months tie to the quarterly figures
  above. FY27 opex actuals are synthetic (prior year x growth), because quarterly GAAP
  opex was not used.
- **FY27 Plan / May Forecast / Working Forecast** hit the three public FY27 guidance points
  for product revenue. Their opex is synthetic.
- **Jul 2026** is the month being closed. Its actuals are synthetic, and the July variances
  are deliberately seeded (see `JULY_SHOCKS`). Q3 FY27 had not been reported when this
  demo was built, so no synthetic number stands in for a reported one.
- Product mix, segments, entities, cost centers, categories, journal entries, roster and
  open reqs are all synthetic. The roster carries no names, and pay is drawn from
  synthetic level bands.

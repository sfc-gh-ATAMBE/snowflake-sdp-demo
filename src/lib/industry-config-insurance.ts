// ═══════════════════════════════════════════════════════════════
// INSURANCE CONFIG — Tier A reference deployment (fictional: Northern Assurance Group plc)
// Interface-compliant reference (validator + G1–G14). All figures are fictional.
// COA uses the fixed statement-cube leaf ids; labels are industry-specific.
// productCategory and drill-down client lists are illustrative assignments.
// ═══════════════════════════════════════════════════════════════

import type { IndustryConfig } from "./industry-config";

export const CONFIG: IndustryConfig = {
  company: {
    full: "Northern Assurance Group plc",
    short: "NAG",
    hq: "Zurich, Switzerland",
    cfo: "Lena Bjornsson",
    cfoTitle: "Group Chief Financial Officer"
  },
  industry: {
    id: "insurance",
    tier: "A",
    description: "Multi-line insurer — Life, P&C, Health, Reinsurance",
    revenueModel: "Premium Revenue Waterfall (GWP → NWP → NEP)",
    cogsModel: "Claims + Commissions + Reinsurance Cession"
  },
  currency: {
    code: "CHF",
    symbol: "CHF",
    fxPair: "CHF/USD",
    fxRate: 0.88
  },
  fiscalYear: {
    currentYear: 2026,
    actualsLabel: "FY2025 Actuals",
    aopLabel: "FY2026 AOP",
    reforecastLabel: "Q3 2026 Reforecast",
    priorYearLabel: "FY2024 Prior Year"
  },
  dimensions: {
    primary: {
      label: "Legal Entity",
      allLabel: "All Entities",
      values: [
        "NAG Zurich AG",
        "NAG Deutschland AG",
        "NAG UK Ltd",
        "NAG Nordics AB"
      ]
    },
    secondary: {
      label: "Line of Business",
      allLabel: "All LOBs",
      values: [
        "Life & Annuities",
        "P&C / General",
        "Health / Group",
        "Reinsurance"
      ]
    },
    tertiary: {
      label: "Product",
      allLabel: "All Products",
      values: [
        "Term Life",
        "Whole Life",
        "Annuities",
        "Motor",
        "Property",
        "Liability",
        "Group Health",
        "Individual Health",
        "Treaty Reinsurance",
        "Facultative"
      ]
    },
    quaternary: {
      label: "Distribution Channel",
      allLabel: "All Channels",
      values: [
        "Agency / Tied",
        "Broker / IFA",
        "Bancassurance",
        "Direct / Digital",
        "Affinity / Group"
      ]
    },
    quinary: {
      label: "Region",
      allLabel: "All Regions",
      values: [
        "Switzerland",
        "DACH ex-CH",
        "UK & Ireland",
        "Nordics",
        "Southern Europe"
      ]
    },
    senary: {
      label: "Reinsurance Layer",
      allLabel: "All Layers",
      values: [
        "Gross",
        "Ceded — Quota Share",
        "Ceded — Excess of Loss",
        "Net Retained"
      ]
    }
  },
  pxq: {
    volumeLabel: "Policies Written",
    priceLabel: "Avg Premium per Policy",
    priceUnit: "CHF/policy",
    formula: "GWP = Policies × Avg Premium",
    streams: [
      {
        code: "life-annuities",
        label: "Life & Annuities",
        share: 0.4
      },
      {
        code: "p-c-general",
        label: "P&C / General",
        share: 0.3
      },
      {
        code: "health-group",
        label: "Health / Group",
        share: 0.2
      },
      {
        code: "reinsurance",
        label: "Reinsurance",
        share: 0.1
      }
    ]
  },
  coa: {
    is: [
      { id: "rev", label: "Total Revenue", level: 0, isGroup: true, source: "calc", formula: "Gross Written Premium & Investment Income − Reinsurance Ceded", children: ["rev-gross", "rev-ded"] },
      { id: "rev-gross", label: "Gross Written Premium, Investment & Fee Income", level: 1, isGroup: false, source: "gl", formula: "" },
      { id: "rev-ded", label: "Reinsurance Ceded & Unearned Premium Movement", level: 1, isGroup: false, source: "gl", formula: "" },
      { id: "cogs", label: "Claims & Acquisition Costs", level: 0, isGroup: true, source: "calc", formula: "Net Claims + Commissions + Reserve Movement", children: ["cogs-mat", "cogs-lab", "cogs-oh"] },
      { id: "cogs-mat", label: "Net Claims Incurred", level: 1, isGroup: false, source: "gl", formula: "" },
      { id: "cogs-lab", label: "Commission Expense", level: 1, isGroup: false, source: "gl", formula: "" },
      { id: "cogs-oh", label: "Reserve Movement (IBNR / IBNER)", level: 1, isGroup: false, source: "gl", formula: "" },
      { id: "gp", label: "Technical Result (Underwriting Profit)", level: 0, isGroup: true, source: "calc", formula: "Total Revenue − Claims & Acquisition Costs", children: ["rev", "cogs"] },
      { id: "gp-pct", label: "Gross Margin %", level: 0, isGroup: false, source: "calc", formula: "GP / Net Revenue x 100", isPct: true },
      { id: "opex-excl", label: "Operating Expenses", level: 0, isGroup: true, source: "calc", formula: "Selling & Marketing + R&D + G&A", children: ["opex-sm", "opex-rd", "opex-ga"] },
      { id: "opex-sm", label: "Distribution & Sales", level: 1, isGroup: false, source: "gl", formula: "" },
      { id: "opex-rd", label: "IT & Digital", level: 1, isGroup: false, source: "gl", formula: "" },
      { id: "opex-ga", label: "Actuarial, Claims Operations & G&A", level: 1, isGroup: false, source: "gl", formula: "" },
      { id: "ebitda", label: "EBITDA", level: 0, isGroup: true, source: "calc", formula: "GP − OpEx", children: ["gp", "opex-excl"] },
      { id: "ebitda-pct", label: "EBITDA Margin %", level: 0, isGroup: false, source: "calc", formula: "EBITDA / Net Revenue x 100", isPct: true },
      { id: "da", label: "Depreciation & Amortization", level: 0, isGroup: true, source: "calc", formula: "Plant & Equipment + Facilities + Technology", children: ["da-plants", "da-facilities", "da-tech"] },
      { id: "da-plants", label: "Depreciation — Premises & Equipment", level: 1, isGroup: false, source: "gl", formula: "" },
      { id: "da-facilities", label: "ROU Lease Depreciation", level: 1, isGroup: false, source: "gl", formula: "" },
      { id: "da-tech", label: "Software & Intangibles Amortisation", level: 1, isGroup: false, source: "gl", formula: "" },
      { id: "ebit", label: "Operating Income", level: 0, isGroup: true, source: "calc", formula: "EBITDA − D&A", children: ["ebitda", "da"] },
      { id: "ebit-pct", label: "Operating Margin %", level: 0, isGroup: false, source: "calc", formula: "Operating Income / Net Revenue x 100", isPct: true },
      { id: "nonop", label: "Net Financial Items", level: 0, isGroup: true, source: "calc", formula: "Interest Income − Interest Expense + Other Financial", children: ["nonop-ii", "nonop-ie", "nonop-oth"] },
      { id: "nonop-ii", label: "Interest Income", level: 1, isGroup: false, source: "gl", formula: "" },
      { id: "nonop-ie", label: "Interest Expense", level: 1, isGroup: false, source: "gl", formula: "" },
      { id: "nonop-oth", label: "FX & Other Financial Items", level: 1, isGroup: false, source: "gl", formula: "" },
      { id: "ebt", label: "Income Before Taxes", level: 0, isGroup: true, source: "calc", formula: "Operating Income + Net Financial Items", children: ["ebit", "nonop"] },
      { id: "tax", label: "Income Taxes", level: 0, isGroup: false, source: "gl", formula: "" },
      { id: "ni", label: "Net Income", level: 0, isGroup: true, source: "calc", formula: "Income Before Taxes − Taxes", children: ["ebt", "tax"] },
      { id: "ni-pct", label: "Net Income Margin %", level: 0, isGroup: false, source: "calc", formula: "NI / Net Revenue x 100", isPct: true },
    ],
    bs: [
      { id: "bs-assets", label: "Total Assets", level: 0, isGroup: true, source: "calc", formula: "Current Assets + Non-Current Assets", children: ["bs-ca", "bs-nca"] },
      { id: "bs-ca", label: "Current Assets", level: 1, isGroup: true, source: "calc", formula: "Cash + Receivables + Inventories + Prepaids", children: ["bs-cash", "bs-ar", "bs-inv", "bs-prepaid"] },
      { id: "bs-cash", label: "Cash & Equivalents", level: 2, isGroup: false, source: "gl", formula: "" },
      { id: "bs-ar", label: "Premium & Reinsurance Receivables", level: 2, isGroup: false, source: "gl", formula: "" },
      { id: "bs-inv", label: "Other Short-Term Assets", level: 2, isGroup: true, source: "calc", formula: "Accrued Income + Work in Progress + Other", children: ["bs-inv-rm", "bs-inv-wip", "bs-inv-fg"] },
      { id: "bs-inv-rm", label: "Accrued Income", level: 3, isGroup: false, source: "gl", formula: "" },
      { id: "bs-inv-wip", label: "Work in Progress (deals & mandates)", level: 3, isGroup: false, source: "gl", formula: "" },
      { id: "bs-inv-fg", label: "Other Short-Term Assets", level: 3, isGroup: false, source: "gl", formula: "" },
      { id: "bs-prepaid", label: "Prepaid Expenses & Other Current Assets", level: 2, isGroup: false, source: "gl", formula: "" },
      { id: "bs-nca", label: "Non-Current Assets", level: 1, isGroup: true, source: "calc", formula: "PP&E + Accum. Depreciation + Intangibles & Goodwill + Other", children: ["bs-ppe-gross", "bs-accum-dep", "bs-intangibles", "bs-other-nca"] },
      { id: "bs-ppe-gross", label: "Premises, Equipment & ROU Assets (gross)", level: 2, isGroup: false, source: "gl", formula: "" },
      { id: "bs-accum-dep", label: "Accumulated Depreciation", level: 2, isGroup: false, source: "gl", formula: "" },
      { id: "bs-intangibles", label: "Goodwill & Intangibles", level: 2, isGroup: false, source: "gl", formula: "" },
      { id: "bs-other-nca", label: "Investment Portfolio", level: 2, isGroup: false, source: "gl", formula: "" },
      { id: "bs-liab-eq", label: "Total Liabilities & Equity", level: 0, isGroup: true, source: "calc", formula: "Current Liabilities + Non-Current Liabilities + Equity", children: ["bs-cl", "bs-ncl", "bs-equity"] },
      { id: "bs-cl", label: "Current Liabilities", level: 1, isGroup: true, source: "calc", formula: "Payables + Accruals + ST Debt + Deferred Revenue", children: ["bs-ap", "bs-accrued", "bs-st-debt", "bs-def-rev"] },
      { id: "bs-ap", label: "Trade Payables", level: 2, isGroup: false, source: "gl", formula: "" },
      { id: "bs-accrued", label: "Accrued Expenses", level: 2, isGroup: false, source: "gl", formula: "" },
      { id: "bs-st-debt", label: "Short-Term Debt", level: 2, isGroup: false, source: "gl", formula: "" },
      { id: "bs-def-rev", label: "Unearned Premium Reserve", level: 2, isGroup: false, source: "gl", formula: "" },
      { id: "bs-ncl", label: "Non-Current Liabilities", level: 1, isGroup: true, source: "calc", formula: "LT Debt + Deferred Tax + Other", children: ["bs-lt-debt", "bs-def-tax", "bs-other-ncl"] },
      { id: "bs-lt-debt", label: "Long-Term Debt", level: 2, isGroup: false, source: "gl", formula: "" },
      { id: "bs-def-tax", label: "Deferred Tax Liabilities", level: 2, isGroup: false, source: "gl", formula: "" },
      { id: "bs-other-ncl", label: "Technical Reserves (claims & IBNR)", level: 2, isGroup: false, source: "gl", formula: "" },
      { id: "bs-equity", label: "Equity", level: 1, isGroup: true, source: "calc", formula: "Share Capital + Retained Earnings + OCI", children: ["bs-share-cap", "bs-retained", "bs-oci"] },
      { id: "bs-share-cap", label: "Share Capital", level: 2, isGroup: false, source: "gl", formula: "" },
      { id: "bs-retained", label: "Retained Earnings", level: 2, isGroup: false, source: "gl", formula: "" },
      { id: "bs-oci", label: "Other Comprehensive Income (incl. CTA)", level: 2, isGroup: false, source: "gl", formula: "" },
    ],
    cf: [
      { id: "cfo", label: "Cash Flow from Operating Activities", level: 0, isGroup: true, source: "calc", formula: "NI + D&A + Working Capital", children: ["cf-ni", "cf-da", "cf-dar", "cf-dinv", "cf-dap", "cf-dwc"] },
      { id: "cf-ni", label: "Net Income", level: 1, isGroup: false, source: "gl", formula: "" },
      { id: "cf-da", label: "Depreciation & Amortization (add-back)", level: 1, isGroup: false, source: "gl", formula: "" },
      { id: "cf-dar", label: "Change in Trade Receivables", level: 1, isGroup: false, source: "gl", formula: "" },
      { id: "cf-dinv", label: "Change in Inventories", level: 1, isGroup: false, source: "gl", formula: "" },
      { id: "cf-dap", label: "Change in Trade Payables", level: 1, isGroup: false, source: "gl", formula: "" },
      { id: "cf-dwc", label: "Change in Technical Reserves & Other", level: 1, isGroup: false, source: "gl", formula: "" },
      { id: "cfi", label: "Cash Flow from Investing Activities", level: 0, isGroup: true, source: "calc", formula: "CapEx + Disposals + Acquisitions / Licensing", children: ["cf-capex", "cf-disposals", "cf-acq"] },
      { id: "cf-capex", label: "Capital Expenditure", level: 1, isGroup: false, source: "gl", formula: "" },
      { id: "cf-disposals", label: "Proceeds from Disposals", level: 1, isGroup: false, source: "gl", formula: "" },
      { id: "cf-acq", label: "Acquisitions", level: 1, isGroup: false, source: "gl", formula: "" },
      { id: "cff", label: "Cash Flow from Financing Activities", level: 0, isGroup: true, source: "calc", formula: "Debt + Share Buyback + Dividends", children: ["cf-debt", "cf-equity", "cf-div"] },
      { id: "cf-debt", label: "Debt Issuance / Repayment", level: 1, isGroup: false, source: "gl", formula: "" },
      { id: "cf-equity", label: "Share Buyback", level: 1, isGroup: false, source: "gl", formula: "" },
      { id: "cf-div", label: "Dividends Paid", level: 1, isGroup: false, source: "gl", formula: "" },
      { id: "cf-net", label: "Net Change in Cash", level: 0, isGroup: true, source: "calc", formula: "CFO + CFI + CFF", children: ["cfo", "cfi", "cff"] },
      { id: "cf-beg-cash", label: "Beginning Cash", level: 0, isGroup: false, source: "gl", formula: "" },
      { id: "cf-end-cash", label: "Ending Cash", level: 0, isGroup: true, source: "calc", formula: "Net Change + Beginning Cash", children: ["cf-net", "cf-beg-cash"] },
      { id: "fcf", label: "Free Cash Flow", level: 0, isGroup: true, source: "calc", formula: "CFO + CapEx", children: ["cfo", "cf-capex"] },
    ],
    statistical: [
      {
        id: "stat-combined-ratio",
        label: "Combined Ratio (%)",
        level: 0,
        isGroup: false,
        source: "gl",
        formula: ""
      },
      {
        id: "stat-loss-ratio",
        label: "Loss Ratio (%)",
        level: 0,
        isGroup: false,
        source: "gl",
        formula: ""
      },
      {
        id: "stat-expense-ratio",
        label: "Expense Ratio (%)",
        level: 0,
        isGroup: false,
        source: "gl",
        formula: ""
      },
      {
        id: "stat-solvency-ii-ratio",
        label: "Solvency II Ratio (%)",
        level: 0,
        isGroup: false,
        source: "gl",
        formula: ""
      },
      {
        id: "stat-investment-yield",
        label: "Investment Yield (%)",
        level: 0,
        isGroup: false,
        source: "gl",
        formula: ""
      }
    ]
  },
  cogs: {
    categories: [
      {
        code: "claims-incurred-net",
        label: "Claims Incurred (Net)",
        share: 0.75
      },
      {
        code: "commission-expense",
        label: "Commission Expense",
        share: 0.1875
      },
      {
        code: "reserve-movement-ibnr-ib",
        label: "Reserve Movement (IBNR/IBNER)",
        share: 0.0625
      }
    ],
    totalPct: 0.8
  },
  opex: {
    costCenters: [
      {
        code: "4100",
        label: "Actuarial & Underwriting",
        glRange: "4100-4199",
        hcLines: [
          {
            label: "Actuarial & Underwriting — Staff",
            baseCost: 145900000,
            headcount: 1535
          }
        ],
        nonHcLines: [
          {
            label: "Actuarial & Underwriting — Third-Party & Services",
            baseCost: 56100000
          },
          {
            label: "Actuarial & Underwriting — Systems & Other",
            baseCost: 22400000
          }
        ]
      },
      {
        code: "4200",
        label: "Claims Operations",
        glRange: "4200-4299",
        hcLines: [
          {
            label: "Claims Operations — Staff",
            baseCost: 132600000,
            headcount: 1396
          }
        ],
        nonHcLines: [
          {
            label: "Claims Operations — Third-Party & Services",
            baseCost: 51000000
          },
          {
            label: "Claims Operations — Systems & Other",
            baseCost: 20400000
          }
        ]
      },
      {
        code: "4300",
        label: "Distribution & Sales",
        glRange: "4300-4399",
        hcLines: [
          {
            label: "Distribution & Sales — Staff",
            baseCost: 119300000,
            headcount: 1256
          }
        ],
        nonHcLines: [
          {
            label: "Distribution & Sales — Third-Party & Services",
            baseCost: 45900000
          },
          {
            label: "Distribution & Sales — Systems & Other",
            baseCost: 18400000
          }
        ]
      },
      {
        code: "4400",
        label: "IT & Digital",
        glRange: "4400-4499",
        hcLines: [],
        nonHcLines: [
          {
            label: "IT & Digital — Third-Party & Services",
            baseCost: 157100000
          },
          {
            label: "IT & Digital — Systems & Other",
            baseCost: 67300000
          }
        ]
      },
      {
        code: "4500",
        label: "Corporate & G&A",
        glRange: "4500-4599",
        hcLines: [
          {
            label: "Corporate & G&A — Staff",
            baseCost: 119300000,
            headcount: 1256
          }
        ],
        nonHcLines: [
          {
            label: "Corporate & G&A — Third-Party & Services",
            baseCost: 45900000
          },
          {
            label: "Corporate & G&A — Systems & Other",
            baseCost: 18400000
          }
        ]
      }
    ],
    totalPct: 0.12
  },
  capex: {
    categories: [
      {
        label: "Core Insurance Platform (PAS)",
        annualAmount: 59500000,
        depreciationYears: 5
      },
      {
        label: "Claims Processing System",
        annualAmount: 34000000,
        depreciationYears: 5
      },
      {
        label: "Digital Customer Portal",
        annualAmount: 34000000,
        depreciationYears: 5
      },
      {
        label: "Actuarial & Risk Modelling Tools",
        annualAmount: 25500000,
        depreciationYears: 10
      },
      {
        label: "Office & Infrastructure",
        annualAmount: 17000000,
        depreciationYears: 20
      }
    ],
    openingGross: 800000000,
    openingAccumDepr: 520000000
  },
  financials: {
    baseRevenue: 8500000000,
    targetRevenue: 9000000000,
    aopCogsPct: 0.8,
    aopOpexPct: 0.12,
    aopGrossMarginPct: 0.2,
    effectiveTaxRate: 0.18,
    tradeDeductionPct: 0,
    buRevenues: {
      "Life & Annuities": 3400000000,
      "P&C / General": 2550000000,
      "Health / Group": 1700000000,
      Reinsurance: 850000000
    },
    buCogsPct: {
      "Life & Annuities": 0.82,
      "P&C / General": 0.75,
      "Health / Group": 0.85,
      Reinsurance: 0.78
    },
    buOpexPct: {
      "Life & Annuities": 0.1,
      "P&C / General": 0.14,
      "Health / Group": 0.1,
      Reinsurance: 0.08
    },
    buDaPct: {
      "Life & Annuities": 0.01,
      "P&C / General": 0.02,
      "Health / Group": 0.01,
      Reinsurance: 0.01
    },
    buEntityShares: {
      "Life & Annuities": {
        "NAG Zurich AG": 0.35,
        "NAG Deutschland AG": 0.25,
        "NAG UK Ltd": 0.25,
        "NAG Nordics AB": 0.15
      },
      "P&C / General": {
        "NAG Zurich AG": 0.3,
        "NAG Deutschland AG": 0.3,
        "NAG UK Ltd": 0.2,
        "NAG Nordics AB": 0.2
      },
      "Health / Group": {
        "NAG Zurich AG": 0.4,
        "NAG Deutschland AG": 0.25,
        "NAG UK Ltd": 0.15,
        "NAG Nordics AB": 0.2
      },
      Reinsurance: {
        "NAG Zurich AG": 0.6,
        "NAG Deutschland AG": 0.15,
        "NAG UK Ltd": 0.15,
        "NAG Nordics AB": 0.1
      }
    },
    productShares: {
      "Term Life": 0.1333,
      "Whole Life": 0.1333,
      Annuities: 0.1333,
      Motor: 0.1,
      Property: 0.1,
      Liability: 0.1,
      "Group Health": 0.1,
      "Individual Health": 0.1,
      "Treaty Reinsurance": 0.05,
      Facultative: 0.05
    },
    channelSplits: {
      Switzerland: 0.2,
      "DACH ex-CH": 0.2,
      "UK & Ireland": 0.2,
      Nordics: 0.2,
      "Southern Europe": 0.2
    },
    regionShares: {
      "Agency / Tied": 0.2,
      "Broker / IFA": 0.2,
      Bancassurance: 0.2,
      "Direct / Digital": 0.2,
      "Affinity / Group": 0.2
    },
    versionMultipliers: {
      actuals: 1,
      "aop-fy26": 1.059,
      "reforecast-q3": 1.07,
      "prior-year": 0.969,
      "actuals-fy26": 1.065
    },
    buGrowthDeltas: {
      "Life & Annuities": {
        actuals: 0,
        "aop-fy26": 0,
        "reforecast-q3": 0.02,
        "prior-year": 0,
        "actuals-fy26": 0.02
      },
      "P&C / General": {
        actuals: 0,
        "aop-fy26": 0,
        "reforecast-q3": 0.01,
        "prior-year": 0,
        "actuals-fy26": 0.01
      },
      "Health / Group": {
        actuals: 0,
        "aop-fy26": 0,
        "reforecast-q3": 0.03,
        "prior-year": 0,
        "actuals-fy26": 0.03
      },
      Reinsurance: {
        actuals: 0,
        "aop-fy26": 0,
        "reforecast-q3": -0.01,
        "prior-year": 0,
        "actuals-fy26": -0.01
      }
    }
  },
  bsRatios: {
    dso: 45,
    dio: 0,
    dpo: 30,
    ppeToRevenue: 0.09,
    capexToRevenue: 0.02,
    dividendPct: 0.45,
    debtRepaymentPct: 0.03
  },
  kpis: {
    primary: [
      {
        label: "Combined Ratio",
        field: "combinedRatio",
        format: "pct",
        target: 95,
        ragThresholds: {
          green: 95,
          amber: 100
        }
      },
      {
        label: "Loss Ratio",
        field: "lossRatio",
        format: "pct",
        target: 62,
        ragThresholds: {
          green: 62,
          amber: 68
        }
      },
      {
        label: "Solvency II Ratio",
        field: "solvency",
        format: "pct",
        target: 180,
        ragThresholds: {
          green: 180,
          amber: 150
        }
      },
      {
        label: "Return on Equity",
        field: "roe",
        format: "pct",
        target: 14,
        ragThresholds: {
          green: 14,
          amber: 10
        }
      }
    ],
    secondary: [
      {
        label: "Expense Ratio",
        field: "expenseRatio",
        format: "pct"
      },
      {
        label: "Investment Yield",
        field: "investmentYield",
        format: "pct"
      },
      {
        label: "GWP Growth",
        field: "gwpGrowth",
        format: "pct"
      },
      {
        label: "Retention Rate",
        field: "retention",
        format: "pct"
      }
    ]
  },
  seasonality: {
    revenue: [
      1.2,
      1.08,
      1.08,
      0.96,
      0.96,
      0.84,
      0.84,
      0.84,
      0.96,
      1.08,
      1.08,
      1.08
    ],
    byBu: {
      "Life & Annuities": [
        1.2,
        1.08,
        1.08,
        0.96,
        0.96,
        0.84,
        0.84,
        0.84,
        0.96,
        1.08,
        1.08,
        1.08
      ],
      "P&C / General": [
        1.32,
        1.08,
        1.08,
        0.96,
        0.96,
        0.84,
        0.84,
        0.84,
        0.96,
        1.08,
        1.08,
        0.96
      ],
      "Health / Group": [
        1.44,
        1.2,
        1.08,
        0.96,
        0.96,
        0.84,
        0.84,
        0.84,
        0.96,
        0.96,
        0.96,
        0.96
      ],
      Reinsurance: [
        1.44,
        1.2,
        1.08,
        0.96,
        0.96,
        0.84,
        0.84,
        0.84,
        0.96,
        0.96,
        0.96,
        0.96
      ]
    }
  },
  scenarios: {
    baseRevenue: 8500000000,
    sliders: [
      {
        id: "gwp_growth",
        label: "GWP Growth",
        unit: "%",
        min: -5,
        max: 15,
        default: 5,
        step: 1
      },
      {
        id: "loss_ratio",
        label: "Loss Ratio",
        unit: "%",
        min: 55,
        max: 80,
        default: 63,
        step: 1
      },
      {
        id: "investment_yield",
        label: "Investment Yield",
        unit: "%",
        min: 1,
        max: 6,
        default: 3.5,
        step: 0.25
      },
      {
        id: "cat_load",
        label: "Catastrophe Load",
        unit: "CHF M",
        min: 0,
        max: 500,
        default: 150,
        step: 25
      }
    ],
    presets: [
      {
        name: "Conservative (Soft Market + Cat)",
        description: "GWP Growth 0%, Loss Ratio 72%, Investment Yield 2.5%, Catastrophe Load 400 CHF M",
        values: {
          gwp_growth: 0,
          loss_ratio: 72,
          investment_yield: 2.5,
          cat_load: 400
        }
      },
      {
        name: "Base Case",
        description: "GWP Growth 5%, Loss Ratio 63%, Investment Yield 3.5%, Catastrophe Load 150 CHF M",
        values: {
          gwp_growth: 5,
          loss_ratio: 63,
          investment_yield: 3.5,
          cat_load: 150
        }
      },
      {
        name: "Aggressive (Hard Market)",
        description: "GWP Growth 12%, Loss Ratio 58%, Investment Yield 4%, Catastrophe Load 80 CHF M",
        values: {
          gwp_growth: 12,
          loss_ratio: 58,
          investment_yield: 4,
          cat_load: 80
        }
      }
    ]
  },
  agents: {
    commandCenter: {
      name: "Insurance Command Center",
      greeting: "I'm the Insurance Command Center. Try asking: \"Combined ratio vs target by LOB?\"",
      capabilities: [
        "Combined ratio vs target by LOB?",
        "Solvency II buffer above SCR?"
      ]
    },
    revenue: {
      name: "Premium & Investment Agent",
      greeting: "I'm the Premium & Investment Agent. Try asking: \"GWP growth by product and channel?\"",
      capabilities: [
        "GWP growth by product and channel?",
        "Investment portfolio yield trend?"
      ]
    },
    cost: {
      name: "Claims & Reserving Agent",
      greeting: "I'm the Claims & Reserving Agent. Try asking: \"Loss ratio by LOB — motor vs property?\"",
      capabilities: [
        "Loss ratio by LOB — motor vs property?",
        "IBNR reserve adequacy?"
      ]
    },
    workforce: {
      name: "Workforce Agent",
      greeting: "I'm the Workforce Agent. Try asking: \"Actuaries-per-LOB ratio?\"",
      capabilities: [
        "Actuaries-per-LOB ratio?",
        "Claims handler capacity vs open claims?"
      ]
    },
    scenario: {
      name: "Cat & Market Scenario Agent",
      greeting: "I'm the Cat & Market Scenario Agent. Try asking: \"If cat losses hit CHF 400M, solvency impact?\"",
      capabilities: [
        "If cat losses hit CHF 400M, solvency impact?",
        "Rate hardening +10% — combined ratio effect?"
      ]
    }
  },
  versions: [
    { id: 1, label: "Actuals", type: "ACTUALS", locked: true, switchoverPeriod: null, status: "system", editable: false },
    { id: 2, label: "Budget", type: "TARGET", locked: true, switchoverPeriod: null, status: "locked", editable: false },
    { id: 3, label: "Q3 Forecast", type: "FORECAST", locked: false, switchoverPeriod: "2026-10", status: "active", editable: true }
  ],
  headcount: {
    baseHc: 12000,
    avgCostPerFte: 95000,
    roles: [
      {
        label: "Actuaries & Underwriters",
        count: 1200,
        costPerFte: 140000
      },
      {
        label: "Claims Handlers",
        count: 2800,
        costPerFte: 70000
      },
      {
        label: "Distribution & Sales",
        count: 2200,
        costPerFte: 95000
      },
      {
        label: "IT & Digital",
        count: 2500,
        costPerFte: 110000
      },
      {
        label: "Corporate & Support",
        count: 3300,
        costPerFte: 75000
      }
    ]
  },
  intercompany: {
    flows: [
      {
        fromEntity: "NAG Zurich AG",
        toEntity: "NAG UK Ltd",
        amount: 450000000,
        description: "Reinsurance Cession — Intra-group reinsurance cession — UK property book"
      },
      {
        fromEntity: "NAG Zurich AG",
        toEntity: "NAG Deutschland AG",
        amount: 120000000,
        description: "Management Fee — Group management services and shared IT"
      }
    ]
  },
  pxqData: {
    "Life & Annuities": {
      monthlyVolume: 39352,
      unitPrice: 7200,
      seasonality: [
        1.2,
        1.08,
        1.08,
        0.96,
        0.96,
        0.84,
        0.84,
        0.84,
        0.96,
        1.08,
        1.08,
        1.08
      ]
    },
    "P&C / General": {
      monthlyVolume: 170000,
      unitPrice: 1250,
      seasonality: [
        1.32,
        1.08,
        1.08,
        0.96,
        0.96,
        0.84,
        0.84,
        0.84,
        0.96,
        1.08,
        1.08,
        0.96
      ]
    },
    "Health / Group": {
      monthlyVolume: 89662,
      unitPrice: 1580,
      seasonality: [
        1.44,
        1.2,
        1.08,
        0.96,
        0.96,
        0.84,
        0.84,
        0.84,
        0.96,
        0.96,
        0.96,
        0.96
      ]
    },
    Reinsurance: {
      monthlyVolume: 301,
      unitPrice: 235000,
      seasonality: [
        1.44,
        1.2,
        1.08,
        0.96,
        0.96,
        0.84,
        0.84,
        0.84,
        0.96,
        0.96,
        0.96,
        0.96
      ]
    }
  },
  currencyConfig: {
    functionalCurrency: "CHF",
    reportingCurrencies: [
      "CHF",
      "EUR",
      "USD",
      "GBP",
      "SEK"
    ],
    defaultReportingCurrency: "CHF",
    pivotCurrency: "USD",
    entityCurrencyMap: {
      "NAG Zurich AG": "CHF",
      "NAG Deutschland AG": "EUR",
      "NAG UK Ltd": "GBP",
      "NAG Nordics AB": "SEK"
    },
    translationRules: {
      incomeStatement: "AVERAGE",
      balanceSheetMonetary: "CLOSING",
      balanceSheetNonMonetary: "HISTORICAL",
      equity: "HISTORICAL",
      cashFlow: "AVERAGE"
    },
    enableCTA: true,
    ctaEquityAccountId: "bs-oci",
    enableRevaluation: true,
    revalPnLAccountId: "nonop-oth",
    fxRateSource: "MANUAL",
    budgetRatePolicy: "FIXED_AT_CREATION"
  },
  securityConfig: {
    enableRLS: true,
    enableDimensionSecurity: true,
    enableDualApproval: true,
    defaultRole: "VIEWER",
    soxComplianceMode: true,
    segregationRules: [
      {
        role1: "PLANNER",
        role2: "APPROVER",
        rule: "CANNOT_COEXIST"
      },
      {
        role1: "ADMIN",
        role2: "AUDITOR",
        rule: "CANNOT_COEXIST"
      }
    ],
    autoLockOnApproval: true,
    autoLockOnPeriodClose: true
  },
  entityMetadata: {
    "NAG Zurich AG": {
      currency: "CHF",
      region: "Switzerland",
      legalSuffix: "AG"
    },
    "NAG Deutschland AG": {
      currency: "EUR",
      region: "DACH",
      legalSuffix: "AG"
    },
    "NAG UK Ltd": {
      currency: "GBP",
      region: "UK & Ireland",
      legalSuffix: "Ltd"
    },
    "NAG Nordics AB": {
      currency: "SEK",
      region: "Nordics",
      legalSuffix: "AB"
    }
  },
  buEntity: {
    "Life & Annuities": "NAG Zurich AG",
    "P&C / General": "NAG Zurich AG",
    "Health / Group": "NAG Zurich AG",
    Reinsurance: "NAG Zurich AG"
  },
  buProducts: {
    "Life & Annuities": [
      "Term Life",
      "Whole Life",
      "Annuities"
    ],
    "P&C / General": [
      "Motor",
      "Property",
      "Liability"
    ],
    "Health / Group": [
      "Group Health",
      "Individual Health"
    ],
    Reinsurance: [
      "Treaty Reinsurance",
      "Facultative"
    ]
  },
  productCategory: {
    "Term Life": "Agency / Tied",
    "Whole Life": "Broker / IFA",
    Annuities: "Bancassurance",
    Motor: "Direct / Digital",
    Property: "Affinity / Group",
    Liability: "Agency / Tied",
    "Group Health": "Broker / IFA",
    "Individual Health": "Bancassurance",
    "Treaty Reinsurance": "Direct / Digital",
    Facultative: "Affinity / Group"
  },
  drillDown: {
    entityClients: {
      "NAG Zurich AG": [
        "Pension Fund Zurich",
        "Corporate Group Life — Novartis",
        "Bancassurance Partner — UBS"
      ],
      "NAG Deutschland AG": [
        "SME Manufacturing",
        "Fleet Motor — PostBus",
        "Property — Swiss Re Campus"
      ],
      "NAG UK Ltd": [
        "Corporate Health — Roche",
        "Individual Health — Expat Programme"
      ],
      "NAG Nordics AB": [
        "Pension Fund Zurich",
        "Corporate Group Life — Novartis",
        "Bancassurance Partner — UBS"
      ]
    },
    invoicePrefix: "NAG-POL",
    documentTypes: [
      "Policy Schedule",
      "Claims Notification",
      "Reinsurance Slip",
      "Premium Bordereaux"
    ]
  },
  narrative: {
    demoScript: {
      commandCenter: "Northern Assurance Group command center — combined ratio, loss ratio, solvency, and RoE at a glance. The combined ratio is THE metric — below 95% means underwriting profit.",
      revenue: "Revenue is a premium waterfall: GWP → NWP (after reinsurance cession) → NEP (after earning pattern) + investment income. Retention rate drives organic growth.",
      cogs: "COGS in insurance = claims + commissions. The loss ratio (claims / NEP) dominates profitability. Cat events create quarterly volatility.",
      opex: "OpEx runs through the expense ratio (OpEx / NEP). Target: 12%. Actuarial capacity and claims handling efficiency are the key operational levers.",
      headcount: "12,000 FTE across actuarial, claims, distribution, IT, and support. Claims handlers scale with claims frequency — P&C motor is the volume driver.",
      capex: "CapEx at 2% of revenue — dominated by core insurance platform (PAS) migration and claims automation.",
      financialStatements: "Insurance-specific BS: investment portfolio as the dominant asset, technical provisions (claims + UPR + life reserves) as dominant liabilities. Solvency II own funds vs SCR constrains growth.",
      scenarios: "Four drivers: GWP growth, loss ratio, investment yield, cat load. A CHF 400M cat event moves the combined ratio by ~4pp.",
      consolidation: "Group consolidation with intra-group reinsurance cession and management fees as the primary intercompany flows."
    },
    cfoAdvisorSignals: [
      "Combined ratio at 93.8% — 1.2pp better than AOP, driven by benign cat year",
      "GWP growth at 5.2% — P&C rate hardening contributing 3pp of price",
      "Solvency II ratio at 195% — well above 180% target, capacity for growth or buyback",
      "Investment yield at 3.6% — portfolio shift to corporate bonds adding 20bps YoY",
      "Key Risk: Motor claims inflation running at 8% — frequency improving but severity up"
    ],
    competitivePositioning: [
      "vs Excel: real-time combined ratio bridge with cat scenario overlay",
      "vs Anaplan: native premium waterfall (GWP→NWP→NEP) and reserving triangle — not custom",
      "vs SAP BPC: pre-built Solvency II ratio planning with SCR sensitivity",
      "vs OneStream: claims development triangle with IBNR projection built into the model"
    ]
  },
  sites: [
    "Zurich HQ",
    "Frankfurt Office",
    "London Office",
    "Stockholm Office"
  ],
  commodities: [
    {
      label: "Swiss 10Y Govt Bond Yield",
      unit: "%"
    },
    {
      label: "Natural Catastrophe PCS Index",
      unit: "index"
    }
  ],
  regulations: {
    primary: "Solvency II / Swiss Solvency Test (SST)",
    safety: "FINMA / BaFin / PRA"
  },
  specialistRole: "Group Chief Actuary"
};

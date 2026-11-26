/**
 * Schema test fixture. ExampleCo is fictional and every figure is made up to
 * exercise validation. It is NOT market data and must not be presented as such.
 */
const src = "Test fixture (illustrative, not real data)";
const asOf = "2026-11-24";

const s = (value: number) => ({ value, source: src, asOf });

export function validModel() {
  return {
    schemaVersion: 1,
    meta: {
      name: "ExampleCo",
      ticker: "EXCO",
      currency: "USD",
      unit: "millions",
      valuationDate: "2026-12-31",
      fiscalYearEnd: "12-31",
    },
    settings: { midYearConvention: false },
    historicals: [
      { year: 2025, revenue: s(1000), ebit: s(150), da: s(40), capex: s(50) },
    ],
    assumptions: {
      years: 3,
      revenueGrowth: [s(0.05), s(0.04), s(0.03)],
      ebitMargin: [s(0.15), s(0.15), s(0.16)],
      daPctRevenue: s(0.04),
      capexPctRevenue: s(0.05),
      nwcPctIncrementalRevenue: s(0.1),
      taxRate: s(0.25),
    },
    wacc: {
      riskFree: s(0.04),
      equityRiskPremium: s(0.05),
      beta: { kind: "levered", value: s(1.0) },
      preTaxCostOfDebt: s(0.05),
      targetDebtToCapital: s(0.2),
    },
    terminal: {
      growth: s(0.02),
      exitMultiple: s(10),
    },
    bridge: {
      debt: s(200),
      leases: s(0),
      minorityInterest: s(0),
      preferred: s(0),
      cash: s(100),
      investments: s(0),
      shares: {
        basic: s(100),
        options: [{ count: s(5), strike: s(20) }],
        rsus: s(2),
      },
    },
    comps: {
      peers: [
        {
          name: "PeerOne",
          ticker: "PR1",
          price: s(30),
          sharesOutstanding: s(80),
          debt: s(150),
          cash: s(50),
          ebitda: s(200),
          sales: s(900),
          netIncome: s(90),
        },
        {
          name: "PeerTwo",
          ticker: "PR2",
          price: s(25),
          sharesOutstanding: s(120),
          debt: s(300),
          cash: s(60),
          ebitda: s(260),
          sales: s(1300),
          netIncome: s(-10),
        },
      ],
      excluded: [] as string[],
    },
  };
}

export type LooseModel = ReturnType<typeof validModel>;

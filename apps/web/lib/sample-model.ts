import { parseModel, type Model } from "@valuation-studio/engine";

/**
 * Illustrative sample. Every figure below is invented to exercise the
 * interface. None of it is market data or a real company's accounts, and the
 * interface says so on screen. Replace it by loading your own model JSON.
 */
const SRC = "Illustrative sample (fictional)";
const AS_OF = "2026-11-27";
const s = (value: number, note?: string) => ({ value, source: SRC, asOf: AS_OF, ...(note ? { note } : {}) });

const peer = (
  name: string,
  ticker: string,
  price: number,
  shares: number,
  debt: number,
  cash: number,
  ebitda: number,
  sales: number,
  netIncome: number,
  extra: Record<string, unknown> = {},
) => ({
  name,
  ticker,
  price: s(price),
  sharesOutstanding: s(shares),
  debt: s(debt),
  cash: s(cash),
  ebitda: s(ebitda),
  sales: s(sales),
  netIncome: s(netIncome),
  ...extra,
});

export const SAMPLE_INPUT = {
  schemaVersion: 1,
  meta: {
    name: "Meridian Industrial Group",
    ticker: "MRDN",
    currency: "USD",
    unit: "millions",
    valuationDate: "2026-12-31",
    fiscalYearEnd: "12-31",
  },
  settings: { midYearConvention: false },
  historicals: [
    { year: 2024, revenue: s(3720), ebit: s(612), da: s(150), capex: s(168), netIncome: s(402) },
    { year: 2025, revenue: s(3950), ebit: s(668), da: s(158), capex: s(176), netIncome: s(441) },
    { year: 2026, revenue: s(4200), ebit: s(714), da: s(168), capex: s(189), netIncome: s(476) },
  ],
  assumptions: {
    years: 5,
    revenueGrowth: [0.065, 0.06, 0.055, 0.05, 0.045].map((g) => s(g)),
    ebitMargin: [0.175, 0.18, 0.185, 0.185, 0.185].map((m) => s(m)),
    daPctRevenue: s(0.04),
    capexPctRevenue: s(0.045),
    nwcPctIncrementalRevenue: s(0.12),
    taxRate: s(0.24),
  },
  wacc: {
    riskFree: s(0.042),
    equityRiskPremium: s(0.05),
    beta: { kind: "levered", value: s(0.95) },
    preTaxCostOfDebt: s(0.052),
    targetDebtToCapital: s(0.2),
  },
  terminal: { growth: s(0.025), exitMultiple: s(11) },
  bridge: {
    debt: s(1800),
    leases: s(250),
    minorityInterest: s(40),
    preferred: s(0),
    cash: s(620),
    investments: s(80),
    shares: {
      basic: s(410),
      rsus: s(4),
      options: [
        { count: s(6), strike: s(18) },
        { count: s(3), strike: s(32) },
      ],
    },
  },
  comps: {
    peers: [
      peer("Alder Machinery", "ALDR", 52.4, 220, 1500, 310, 1010, 5600, 640),
      peer("Brandt Components", "BRNT", 31.8, 480, 2100, 450, 1500, 7900, 810, {
        rsus: s(6),
        options: [{ count: s(12), strike: s(24) }],
      }),
      peer("Calloway Systems", "CLWY", 78.2, 150, 600, 520, 720, 3600, 430),
      peer("Dunmore Controls", "DNMR", 24.1, 390, 2600, 240, 1180, 6300, 205),
      peer("Easton Dynamics", "ESTN", 44.9, 260, 900, 380, 960, 4700, 560),
      peer("Fairhaven Tools", "FRHV", 18.6, 340, 1700, 150, 540, 3900, -35),
    ],
    excluded: ["DNMR"],
  },
};

export function loadSample(): Model {
  const parsed = parseModel(SAMPLE_INPUT);
  if (!parsed.ok) {
    throw new Error(`Sample model is invalid: ${JSON.stringify(parsed.issues)}`);
  }
  return parsed.model;
}

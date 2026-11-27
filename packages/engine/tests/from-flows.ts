import { parseModel, type Model } from "../src";
import { validModel } from "./fixtures";

/**
 * Test helper: build a model from printed free cash flows.
 * Used by the published-example tests and the sensitivity tests.
 *
 * Published worked examples are transcribed as numbers only. No third-party text
 * or files are copied here. Each block names its source and the date the
 * figures were checked against the source page or document.
 *
 * How a published example is fed to the engine: when a source prints free cash
 * flow directly, revenue stands in for it. Base revenue 1, EBIT margin 100%, and
 * tax, D&A, capex and working capital all zero, so UFCF equals revenue in each
 * year. Growth rates are chosen to make revenue equal the printed flows. This
 * tests discounting, terminal value and the equity bridge. It does not test the
 * projection module, because those sources do not publish the operating build.
 *
 * Printed figures are rounded by their authors, so comparisons use the source's
 * own precision.
 */
export function fromFlows(opts: {
  flows: number[];
  terminalGrowth: number;
  debt: number;
  cash: number;
  exitMultiple?: number;
  basicShares?: number;
}): Model {
  const m = validModel() as unknown as Record<string, any>;
  const src = (value: number) => ({ value, source: "Published worked example (see test header)", asOf: "2026-11-26" });
  m.meta.valuationDate = "2026-12-31";
  m.meta.fiscalYearEnd = "12-31";
  m.settings = { midYearConvention: false };
  m.historicals = [{ year: 2026, revenue: src(1), ebit: src(1), da: src(0), capex: src(0) }];
  const growth: number[] = [];
  let prev = 1;
  for (const f of opts.flows) {
    growth.push(f / prev - 1);
    prev = f;
  }
  m.assumptions = {
    years: opts.flows.length,
    revenueGrowth: growth.map(src),
    ebitMargin: opts.flows.map(() => src(1)),
    daPctRevenue: src(0),
    capexPctRevenue: src(0),
    nwcPctIncrementalRevenue: src(0),
    taxRate: src(0),
  };
  m.terminal = { growth: src(opts.terminalGrowth), exitMultiple: src(opts.exitMultiple ?? 1) };
  m.bridge = {
    debt: src(opts.debt),
    leases: src(0),
    minorityInterest: src(0),
    preferred: src(0),
    cash: src(opts.cash),
    investments: src(0),
    shares: { basic: src(opts.basicShares ?? 1), options: [], rsus: src(0) },
  };
  const parsed = parseModel(m);
  if (!parsed.ok) throw new Error(JSON.stringify(parsed.issues));
  return parsed.model;
}

import { describe, expect, it } from "vitest";
import { bridgeToEquity, computeDcf, parseModel, type Model } from "../src";
import { validModel } from "./fixtures";

/**
 * Published worked examples, transcribed as numbers only. No third-party text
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
function fromFlows(opts: {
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

function dcf(model: Model, rate: number, growth?: number) {
  const r = computeDcf(model, rate, growth === undefined ? {} : { terminalGrowth: growth });
  if (!r.ok) throw new Error(r.error.code);
  return r.value;
}

function gordon(model: Model, rate: number, growth?: number) {
  const g = dcf(model, rate, growth).gordon;
  if (!g.ok) throw new Error(g.error.code);
  return g.value;
}

/** True when `actual` rounds to the printed one-decimal figure, allowing for the source's own rounding. */
const matchesPrinted = (actual: number, printed: number, tolerance = 0.05) =>
  Math.abs(actual - printed) < tolerance;

describe("Published example: ICAN preparation page, 'Discounted Cash Flow Valuation of a Business'", () => {
  // Source: accountants.ng, https://accountants.ng/ican/skills/financial-management/discounted-cash-flow-valuation/
  // Section "A worked example". Page dated "Updated 8 November 2026"; checked 2026-11-26.
  // The source is copyright Accountants.ng. Only the printed numbers are used here.
  // Currency: Nigerian naira, millions. The company is unnamed on the page.
  // FCFF years 1-5: 68, 74, 81, 88, 94. WACC 13%, perpetual growth 4%,
  // end-of-year discounting, net debt 150.
  const model = fromFlows({ flows: [68, 74, 81, 88, 94], terminalGrowth: 0.04, debt: 150, cash: 0 });

  it("reproduces the printed present value of the five forecast flows", () => {
    expect(matchesPrinted(dcf(model, 0.13).pvOfCashFlows, 279.3)).toBe(true);
  });

  it("reproduces the printed terminal value and its present value", () => {
    const g = gordon(model, 0.13);
    expect(matchesPrinted(g.terminalValue, 1086.2)).toBe(true);
    expect(matchesPrinted(g.pvTerminalValue, 589.6)).toBe(true);
  });

  it("reproduces the printed enterprise value and equity value", () => {
    const g = gordon(model, 0.13);
    expect(matchesPrinted(g.enterpriseValue, 868.8)).toBe(true);
    const b = bridgeToEquity(model, g.enterpriseValue);
    if (!b.ok) throw new Error(b.error.code);
    expect(matchesPrinted(b.value.equityValue, 718.8)).toBe(true);
  });

  it("reproduces the printed sensitivity rows", () => {
    const rows: [number, number, number][] = [
      [0.12, 0.04, 980.0],
      [0.13, 0.04, 868.8],
      [0.14, 0.04, 779.9],
      [0.13, 0.03, 804.8],
      [0.13, 0.05, 948.9],
    ];
    for (const [rate, growth, printed] of rows) {
      const ev = gordon(model, rate, growth).enterpriseValue;
      expect(matchesPrinted(ev, printed), `WACC ${rate}, g ${growth}: engine ${ev}, printed ${printed}`).toBe(true);
    }
  });
});

describe("Published example: LIUC Universita Cattaneo, Corporate Finance, Lesson 10 (2018), slides 28-29", () => {
  // Source: https://my.liuc.it/MatSup/2018/A83152/2018_CF%20Lesson%2010.pdf, checked 2026-11-26.
  // Copyright LIUC; no open licence is stated. Only printed numbers are used here.
  // Currency and units are not stated in the source.
  //
  // Partial check only. The slide's terminal value is
  //   (2,687 / (0.057 - 0.01)) / (1.057)^4
  // that is, the final-year flow with no (1+g) step-up, discounted four years
  // for a three-year forecast. That is the slide's own convention (its slide 18
  // formula), not the standard Gordon growth method the engine implements. So
  // the engine is checked on the two parts that do not depend on the convention:
  // the present value of the forecast flows, and the equity bridge. The slide's
  // terminal value is asserted as arithmetic on the printed formula, and the
  // engine's standard result is asserted beside it so the difference is on record.
  //
  // The valuation formula uses 2,508 and 2,687 for years 2 and 3. The cash flow
  // table on slide 28 prints 2,507 and 2,688. The printed present value 6,716.90
  // follows the formula's figures, so those are used here.
  const model = fromFlows({ flows: [2322, 2508, 2687], terminalGrowth: 0.01, debt: 7847, cash: 8 });
  const wacc = 0.057;

  it("reproduces the printed present value of the forecast flows", () => {
    expect(matchesPrinted(dcf(model, wacc).pvOfCashFlows, 6716.9, 0.01)).toBe(true);
  });

  it("reproduces the printed equity value from the printed enterprise value", () => {
    const b = bridgeToEquity(model, 52517.36);
    if (!b.ok) throw new Error(b.error.code);
    expect(b.value.equityValue).toBeCloseTo(44678.36, 2);
  });

  it("documents the slide's terminal value convention against the engine's standard one", () => {
    // The slide's printed terminal value present value, from its own formula.
    const slidePvTv = 2687 / (wacc - 0.01) / (1 + wacc) ** 4;
    expect(slidePvTv).toBeCloseTo(45800.46, 2);

    const g = gordon(model, wacc);
    // Engine, standard Gordon growth: 2,687 x 1.01 / 0.047, discounted three years.
    expect(g.pvTerminalValue).toBeCloseTo(48895.2, 1);
    expect(g.enterpriseValue).toBeCloseTo(55612.1, 1);
    // The two conventions differ by well over a rounding error. This is expected.
    expect(g.enterpriseValue - 52517.36).toBeGreaterThan(3000);
  });
});

describe("Published example: OpenStax, Principles of Finance, section 11.3 (Mayweather Inc.)", () => {
  // Source: https://openstax.org/books/principles-finance/pages/11-3-discounted-cash-flow-dcf-model, checked 2026-11-27.
  // Licence: Creative Commons Attribution-NonCommercial-ShareAlike (stated on the page).
  // Only printed numbers are used here, with attribution; no text is copied.
  // Currency: US dollars. Cash flow $2.0 million in year 1, growing 3% a year, six
  // years, discount rate 8%, end-of-year discounting. The terminal value is
  // 2.5 x the discounted year-6 flow. Because discounting is linear, that equals
  // a terminal value of 2.5 x the undiscounted year-6 flow, discounted six years,
  // which is how the engine's exit-multiple method works, so it reproduces the
  // book's total with the multiple applied to the final-year cash flow.
  const flows = [0, 1, 2, 3, 4, 5].map((i) => 2_000_000 * 1.03 ** i);
  const model = fromFlows({ flows, terminalGrowth: 0.01, debt: 0, cash: 0, exitMultiple: 2.5, basicShares: 1_000_000 });

  it("reproduces the printed present value of each year's cash flow", () => {
    const printed = [1851852, 1766118, 1684353, 1606374, 1532005, 1461079];
    const years = dcf(model, 0.08).years;
    printed.forEach((p, i) => expect(Math.abs(years[i]!.presentValue - p), `year ${i + 1}`).toBeLessThan(0.5));
  });

  it("reproduces the printed terminal value and total value", () => {
    const x = dcf(model, 0.08).exit;
    if (!x.ok) throw new Error(x.error.code);
    expect(Math.abs(x.value.pvTerminalValue - 3652697)).toBeLessThan(0.5);
    // The book prints 13,554,477; its rounded per-year values sum to 13,554,478.
    expect(Math.abs(x.value.enterpriseValue - 13554477)).toBeLessThan(1);
  });

  it("reproduces the printed value per share", () => {
    const x = dcf(model, 0.08).exit;
    if (!x.ok) throw new Error(x.error.code);
    const b = bridgeToEquity(model, x.value.enterpriseValue);
    if (!b.ok) throw new Error(b.error.code);
    if (!b.value.perShare.ok) throw new Error(b.value.perShare.error.code);
    expect(b.value.perShare.value.price).toBeCloseTo(13.55, 2);
  });
});

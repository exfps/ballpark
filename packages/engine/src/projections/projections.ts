import type { Model } from "../schema/model";
import type { TraceBuilder } from "../trace/trace";

export type ProjectionRow = {
  /** Fiscal year label (the calendar year in which the fiscal year ends). */
  year: number;
  revenue: number;
  ebit: number;
  ebitda: number;
  taxes: number;
  nopat: number;
  da: number;
  capex: number;
  deltaNwc: number;
  /** Unlevered free cash flow for a full fiscal year, before any stub adjustment. */
  ufcf: number;
};

function at<T>(items: readonly T[], i: number): T {
  const v = items[i];
  if (v === undefined) {
    // Unreachable for a model that passed schema validation.
    throw new Error(`Missing entry at index ${i}`);
  }
  return v;
}

/**
 * Project revenue, EBIT and unlevered free cash flow.
 *
 *   revenue_t = revenue_(t-1) * (1 + growth_t)
 *   EBIT_t    = revenue_t * margin_t
 *   taxes_t   = max(EBIT_t, 0) * tax rate    (no tax credit on a loss: net
 *                                             operating losses are not modelled)
 *   NOPAT_t   = EBIT_t - taxes_t
 *   UFCF_t    = NOPAT_t + D&A_t - capex_t - change in NWC_t
 *
 * The model must already have passed schema validation.
 */
export function project(
  model: Model,
  baseRevenue: number,
  firstYear: number,
  trace: TraceBuilder,
): ProjectionRow[] {
  const a = model.assumptions;
  const rows: ProjectionRow[] = [];
  let prevRevenue = baseRevenue;
  let prevRevenueId = `input.historicals.${firstYear - 1}.revenue`;

  for (let i = 0; i < a.years; i++) {
    const year = firstYear + i;
    const growthId = `input.assumptions.revenueGrowth.${i}`;
    const marginId = `input.assumptions.ebitMargin.${i}`;

    const revenue = trace.line(
      `rev.${year}`,
      `Revenue ${year}`,
      "prior revenue x (1 + growth)",
      prevRevenue * (1 + at(a.revenueGrowth, i).value),
      [prevRevenueId, growthId],
    );
    const ebit = trace.line(`ebit.${year}`, `EBIT ${year}`, "revenue x EBIT margin", revenue * at(a.ebitMargin, i).value, [
      `rev.${year}`,
      marginId,
    ]);
    const da = trace.line(`da.${year}`, `D&A ${year}`, "revenue x D&A %", revenue * a.daPctRevenue.value, [
      `rev.${year}`,
      "input.assumptions.daPctRevenue",
    ]);
    const ebitda = trace.line(`ebitda.${year}`, `EBITDA ${year}`, "EBIT + D&A", ebit + da, [
      `ebit.${year}`,
      `da.${year}`,
    ]);
    const taxes = trace.line(
      `tax.${year}`,
      `Taxes on EBIT ${year}`,
      "max(EBIT, 0) x tax rate",
      Math.max(ebit, 0) * a.taxRate.value,
      [`ebit.${year}`, "input.assumptions.taxRate"],
    );
    const nopat = trace.line(`nopat.${year}`, `NOPAT ${year}`, "EBIT - taxes", ebit - taxes, [
      `ebit.${year}`,
      `tax.${year}`,
    ]);
    const capex = trace.line(`capex.${year}`, `Capex ${year}`, "revenue x capex %", revenue * a.capexPctRevenue.value, [
      `rev.${year}`,
      "input.assumptions.capexPctRevenue",
    ]);
    const deltaNwc = trace.line(
      `dnwc.${year}`,
      `Change in NWC ${year}`,
      "NWC % x (revenue - prior revenue)",
      a.nwcPctIncrementalRevenue.value * (revenue - prevRevenue),
      [`rev.${year}`, prevRevenueId, "input.assumptions.nwcPctIncrementalRevenue"],
    );
    const ufcf = trace.line(
      `ufcf.${year}`,
      `Unlevered free cash flow ${year}`,
      "NOPAT + D&A - capex - change in NWC",
      nopat + da - capex - deltaNwc,
      [`nopat.${year}`, `da.${year}`, `capex.${year}`, `dnwc.${year}`],
    );

    rows.push({ year, revenue, ebit, ebitda, taxes, nopat, da, capex, deltaNwc, ufcf });
    prevRevenue = revenue;
    prevRevenueId = `rev.${year}`;
  }
  return rows;
}

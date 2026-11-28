import { err, ok, type Result } from "../errors/result";

export type TerminalOutcome = {
  method: "gordon" | "exit";
  /** Terminal value at the terminal date (end of the final projected year). */
  terminalValue: number;
  /** Terminal value discounted to the valuation date. */
  pvTerminalValue: number;
  enterpriseValue: number;
  /** Share of enterprise value that comes from the terminal value, in [0, 1]. */
  terminalValueShare: number;
  /** Terminal value divided by final-year EBITDA; null if EBITDA is not positive. */
  impliedExitMultiple: number | null;
  /** Perpetual growth rate that would reproduce this terminal value; null if undefined. */
  impliedGrowth: number | null;
};

/**
 * Under the mid-year convention a Gordon terminal value is worth (1 + r)^0.5
 * more at the terminal date, because the perpetuity's cash flows arrive half a
 * year earlier than end-of-year timing assumes. Expressed at the terminal date
 * this makes it directly comparable with an exit-multiple terminal value.
 * Discounting the plain Gordon value at (terminal time - 0.5) is equivalent.
 */
export function midYearUplift(rate: number, midYear: boolean): number {
  return midYear ? Math.pow(1 + rate, 0.5) : 1;
}

export type TerminalInputs = {
  rate: number;
  growth: number;
  /** Final-year full-period unlevered free cash flow. */
  finalUfcf: number;
  finalEbitda: number;
  exitMultiple: number;
  midYear: boolean;
  /** Discount factor at the terminal date. */
  terminalDiscountFactor: number;
  /** Present value of the explicit-period cash flows. */
  pvOfCashFlows: number;
};

/** Gordon growth: TV = UFCF_N x (1 + g) / (r - g), with the mid-year uplift where it applies. */
export function gordonGrowth(i: TerminalInputs): Result<TerminalOutcome> {
  if (i.growth >= i.rate) {
    return err(
      "GROWTH_NOT_BELOW_DISCOUNT_RATE",
      `Terminal growth (${(i.growth * 100).toFixed(2)}%) must be below the discount rate (${(i.rate * 100).toFixed(2)}%)`,
    );
  }
  if (i.finalUfcf <= 0) {
    return err(
      "NON_POSITIVE_TERMINAL_CASH_FLOW",
      "Final-year free cash flow is not positive, so a perpetuity growth value is not meaningful",
    );
  }
  const terminalValue =
    ((i.finalUfcf * (1 + i.growth)) / (i.rate - i.growth)) * midYearUplift(i.rate, i.midYear);
  return ok(finish("gordon", terminalValue, i, i.growth));
}

/** Exit multiple: TV = EBITDA_N x multiple, valued at the terminal date. */
export function exitMultiple(i: TerminalInputs): Result<TerminalOutcome> {
  if (i.finalEbitda <= 0) {
    return err("NON_POSITIVE_TERMINAL_EBITDA", "Final-year EBITDA is not positive, so an exit multiple value is not meaningful");
  }
  const terminalValue = i.finalEbitda * i.exitMultiple;
  return ok(finish("exit", terminalValue, i, null));
}

/**
 * Perpetual growth implied by a terminal value, from
 *   TV = UFCF x (1 + g) x u / (r - g)   =>   g = (TV x r - UFCF x u) / (TV + UFCF x u)
 * where u is the mid-year uplift.
 */
export function impliedGrowth(
  terminalValue: number,
  rate: number,
  finalUfcf: number,
  midYear: boolean,
): number | null {
  const u = midYearUplift(rate, midYear);
  const denominator = terminalValue + finalUfcf * u;
  if (denominator <= 0) return null;
  return (terminalValue * rate - finalUfcf * u) / denominator;
}

function finish(
  method: "gordon" | "exit",
  terminalValue: number,
  i: TerminalInputs,
  knownGrowth: number | null,
): TerminalOutcome {
  const pvTerminalValue = terminalValue * i.terminalDiscountFactor;
  const enterpriseValue = i.pvOfCashFlows + pvTerminalValue;
  return {
    method,
    terminalValue,
    pvTerminalValue,
    enterpriseValue,
    terminalValueShare: pvTerminalValue / enterpriseValue,
    impliedExitMultiple: i.finalEbitda > 0 ? terminalValue / i.finalEbitda : null,
    impliedGrowth:
      knownGrowth !== null ? knownGrowth : impliedGrowth(terminalValue, i.rate, i.finalUfcf, i.midYear),
  };
}

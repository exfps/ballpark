export type Timing = {
  /** Share of the first fiscal year still to come, in (0, 1]. */
  stubFraction: number;
  /** Time in years from the valuation date to the end of each projected year. */
  periodEnds: number[];
  /** Time at which each year's cash flow is treated as arriving. */
  cashFlowTimes: number[];
  /** Time of the terminal date: the end of the final projected year. */
  terminalTime: number;
};

/**
 * Year 1 runs from the valuation date to the first fiscal year end, so it lasts
 * `stubFraction` of a year; every later year lasts a full year.
 *
 * End-of-period: a cash flow arrives at the end of its year.
 * Mid-year: it arrives halfway through its period, so year 1 arrives at
 * stub / 2 and year i >= 2 arrives half a year before its period end.
 */
export function buildTiming(stubFraction: number, years: number, midYear: boolean): Timing {
  const periodEnds: number[] = [];
  for (let i = 0; i < years; i++) {
    periodEnds.push(stubFraction + i);
  }
  const cashFlowTimes = periodEnds.map((end, i) => {
    if (!midYear) return end;
    return i === 0 ? stubFraction / 2 : end - 0.5;
  });
  return {
    stubFraction,
    periodEnds,
    cashFlowTimes,
    terminalTime: periodEnds[periodEnds.length - 1] as number,
  };
}

export function discountFactor(rate: number, time: number): number {
  return 1 / Math.pow(1 + rate, time);
}

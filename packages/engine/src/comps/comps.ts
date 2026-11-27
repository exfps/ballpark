import { err, ok, type Result } from "../errors/result";
import type { Model } from "../schema/model";

export type MultipleKind = "evToEbitda" | "evToSales" | "priceToEarnings";

export const MULTIPLE_KINDS: readonly MultipleKind[] = ["evToEbitda", "evToSales", "priceToEarnings"];

/** One multiple for one peer: a number, or the reason there is none. */
export type PeerMultiple =
  | { ok: true; value: number }
  | { ok: false; reason: "NON_POSITIVE_DENOMINATOR" };

export type PeerRow = {
  name: string;
  ticker: string;
  /** True when the user excluded this peer; its multiples are shown but left out of the statistics. */
  excluded: boolean;
  /** Shares used for the market cap: diluted when the peer has RSU or option data, otherwise basic. */
  shares: number;
  /** True when RSUs or options were supplied and the share count is diluted. */
  diluted: boolean;
  /** Price x shares. */
  marketCap: number;
  /** Market cap + debt + minority interest + preferred - cash. */
  enterpriseValue: number;
  multiples: Record<MultipleKind, PeerMultiple>;
};

export type MultipleStats = {
  /** Number of peers contributing to the statistics for this multiple. */
  count: number;
  mean: number;
  median: number;
  min: number;
  max: number;
  /** 25th and 75th percentiles, linear interpolation (same as Excel QUARTILE.INC). */
  q1: number;
  q3: number;
};

/**
 * Percentile of a sorted array by linear interpolation between closest ranks,
 * position p x (n - 1). This is Excel's PERCENTILE.INC / QUARTILE.INC.
 */
export function percentile(sorted: readonly number[], p: number): number {
  const n = sorted.length;
  if (n === 0) throw new Error("percentile of an empty list");
  const pos = p * (n - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  const a = sorted[lo] as number;
  const b = sorted[hi] as number;
  return a + (b - a) * (pos - lo);
}

export function summarise(values: readonly number[]): Result<MultipleStats> {
  if (values.length === 0) {
    return err("NO_VALID_MULTIPLES", "No peer has a usable value for this multiple");
  }
  const sorted = [...values].sort((x, y) => x - y);
  const sum = sorted.reduce((t, v) => t + v, 0);
  return ok({
    count: sorted.length,
    mean: sum / sorted.length,
    median: percentile(sorted, 0.5),
    min: sorted[0] as number,
    max: sorted[sorted.length - 1] as number,
    q1: percentile(sorted, 0.25),
    q3: percentile(sorted, 0.75),
  });
}

export type CompsResult = {
  peers: PeerRow[];
  /** Statistics per multiple, over peers that are not excluded and have a usable multiple. */
  stats: Record<MultipleKind, Result<MultipleStats>>;
};

/**
 * Trading multiples for each peer and summary statistics across them.
 *
 *   market cap = price x shares, where shares are basic, or diluted by the
 *                treasury stock method when the peer has RSU or option data
 *   EV         = market cap + debt + minority interest + preferred - cash
 *   EV/EBITDA  = EV / EBITDA      EV/Sales = EV / sales      P/E = market cap / net income
 *
 * A multiple whose denominator is zero or negative is not meaningful and is
 * left out of the statistics, with the reason recorded on the peer. It is never
 * set to zero, infinity or NaN. Peers the user excluded still appear in the
 * table but do not enter the statistics.
 *
 * Inputs are the peers' own reported figures as entered. Whether EBITDA and net
 * income are on the same basis (trailing, forward, adjusted) is the user's
 * responsibility; the source note on each input is where that is recorded.
 */
export function computeComps(model: Model): CompsResult {
  const excluded = new Set(model.comps.excluded);
  const peers: PeerRow[] = model.comps.peers.map((p) => {
    // Treasury stock method at the peer's own price: the price is known, so no iteration is needed.
    const price = p.price.value;
    const diluted = p.rsus !== undefined || p.options !== undefined;
    const optionShares = (p.options ?? []).reduce(
      (sum, o) => (price > o.strike.value ? sum + o.count.value * (1 - o.strike.value / price) : sum),
      0,
    );
    const shares = p.sharesOutstanding.value + (p.rsus?.value ?? 0) + optionShares;
    const marketCap = price * shares;
    const enterpriseValue =
      marketCap + p.debt.value + (p.minorityInterest?.value ?? 0) + (p.preferred?.value ?? 0) - p.cash.value;
    const divide = (num: number, den: number): PeerMultiple =>
      den > 0 ? { ok: true, value: num / den } : { ok: false, reason: "NON_POSITIVE_DENOMINATOR" };
    return {
      name: p.name,
      ticker: p.ticker,
      excluded: excluded.has(p.ticker),
      shares,
      diluted,
      marketCap,
      enterpriseValue,
      multiples: {
        evToEbitda: divide(enterpriseValue, p.ebitda.value),
        evToSales: divide(enterpriseValue, p.sales.value),
        priceToEarnings: divide(marketCap, p.netIncome.value),
      },
    };
  });

  const stat = (kind: MultipleKind): Result<MultipleStats> => {
    const values: number[] = [];
    for (const row of peers) {
      const m = row.multiples[kind];
      if (!row.excluded && m.ok) values.push(m.value);
    }
    return summarise(values);
  };

  return {
    peers,
    stats: {
      evToEbitda: stat("evToEbitda"),
      evToSales: stat("evToSales"),
      priceToEarnings: stat("priceToEarnings"),
    },
  };
}

export type ImpliedRange = { low: number; median: number; high: number };

export type ImpliedValuation = {
  /** Enterprise value implied by EV/EBITDA; low and high are the 25th and 75th percentile multiples. */
  evFromEbitda: Result<ImpliedRange>;
  evFromSales: Result<ImpliedRange>;
  /** Equity value implied by P/E. Convert to a per-share value with the treasury method. */
  equityFromEarnings: Result<ImpliedRange>;
};

/**
 * Apply peer multiples to the target's own metrics. A target metric that is not
 * positive gives no implied value for that multiple (NON_POSITIVE_DENOMINATOR),
 * and a multiple with no usable peers passes its NO_VALID_MULTIPLES error through.
 * The range is the 25th to 75th percentile of peer multiples around the median,
 * not a confidence interval.
 */
export function impliedFromComps(
  comps: CompsResult,
  target: { ebitda: number; sales: number; netIncome: number },
): ImpliedValuation {
  const apply = (stats: Result<MultipleStats>, metric: number, label: string): Result<ImpliedRange> => {
    if (!stats.ok) return stats;
    if (!(metric > 0)) {
      return err("NON_POSITIVE_DENOMINATOR", `Target ${label} is not positive, so a multiple cannot be applied to it`);
    }
    return ok({ low: stats.value.q1 * metric, median: stats.value.median * metric, high: stats.value.q3 * metric });
  };
  return {
    evFromEbitda: apply(comps.stats.evToEbitda, target.ebitda, "EBITDA"),
    evFromSales: apply(comps.stats.evToSales, target.sales, "sales"),
    equityFromEarnings: apply(comps.stats.priceToEarnings, target.netIncome, "net income"),
  };
}

import { err, ok, type Result } from "../errors/result";

export type OptionInput = { count: number; strike: number };

export type OptionTranche = OptionInput & {
  inTheMoney: boolean;
  /** Net new shares: count x (1 - strike / price) if in the money, else 0. */
  netShares: number;
};

export type TreasuryResult = {
  /** Equity value per diluted share. */
  price: number;
  basicShares: number;
  rsus: number;
  /** One entry per input option tranche, in input order. */
  options: OptionTranche[];
  optionNetShares: number;
  dilutedShares: number;
};

/**
 * Equity value per diluted share under the treasury stock method.
 *
 * Diluted shares depend on the price, and the price is equity value divided by
 * diluted shares, which looks circular. It has an exact solution. Multiplying
 * through, equity value as a function of price is
 *
 *   E(P) = P x (basic + RSUs) + sum over options of count x max(P - strike, 0)
 *
 * which is continuous, piecewise linear and strictly increasing in P, so a
 * unique price solves E(P) = equity value. Adding the options in order of
 * strike and solving each linear piece finds it directly: no iteration and no
 * tolerance. Options are in the money exactly when the price exceeds the
 * strike; an option at the money adds no shares.
 *
 * RSUs are counted in full. Equity value must be positive.
 */
export function treasuryStockPrice(
  equityValue: number,
  basicShares: number,
  rsus: number,
  options: readonly OptionInput[],
): Result<TreasuryResult> {
  if (!(equityValue > 0)) {
    return err(
      "NON_POSITIVE_EQUITY_VALUE",
      "Equity value is not positive, so a per-share value is not meaningful",
    );
  }
  const base = basicShares + rsus;
  const sorted = options.filter((o) => o.count > 0).sort((a, b) => a.strike - b.strike);

  let addedCount = 0;
  let addedProceeds = 0; // sum of count x strike for options already in the money
  let price = equityValue / base;
  for (let j = 0; ; j++) {
    price = (equityValue + addedProceeds) / (base + addedCount);
    const next = sorted[j];
    if (next === undefined || price <= next.strike) break;
    addedCount += next.count;
    addedProceeds += next.count * next.strike;
  }

  const tranches: OptionTranche[] = options.map((o) => {
    const inTheMoney = o.count > 0 && price > o.strike;
    return { ...o, inTheMoney, netShares: inTheMoney ? o.count * (1 - o.strike / price) : 0 };
  });
  const optionNetShares = tranches.reduce((sum, t) => sum + t.netShares, 0);

  return ok({
    price,
    basicShares,
    rsus,
    options: tranches,
    optionNetShares,
    dilutedShares: base + optionNetShares,
  });
}

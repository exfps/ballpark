import { err, ok, type Result } from "../errors/result";
import type { Model } from "../schema/model";
import { TraceBuilder, type TraceLine } from "../trace/trace";
import { treasuryStockPrice, type TreasuryResult } from "./treasury";

export type BridgeResult = {
  enterpriseValue: number;
  debt: number;
  leases: number;
  minorityInterest: number;
  preferred: number;
  cash: number;
  investments: number;
  /** May be negative. A negative equity value is reported, not hidden. */
  equityValue: number;
  /** Per-share value; an error when equity value is not positive. */
  perShare: Result<TreasuryResult>;
  trace: TraceLine[];
};

/**
 * Enterprise value to equity value, then to a value per diluted share.
 *
 *   equity value = EV - debt - leases - minority interest - preferred
 *                  + cash + investments
 *
 * The model's balance-sheet figures are used as entered. They should be dated
 * at or near the valuation date; each carries its own source and date.
 */
export function bridgeToEquity(model: Model, enterpriseValue: number): Result<BridgeResult> {
  if (!Number.isFinite(enterpriseValue)) {
    return err("INVALID_ENTERPRISE_VALUE", `Enterprise value must be a finite number, got ${enterpriseValue}`);
  }
  const b = model.bridge;
  const trace = new TraceBuilder();

  trace.line("bridge.ev", "Enterprise value", "from the DCF method selected", enterpriseValue, []);
  const debt = b.debt.value;
  const leases = b.leases.value;
  const minorityInterest = b.minorityInterest.value;
  const preferred = b.preferred.value;
  const cash = b.cash.value;
  const investments = b.investments.value;

  const equityValue = trace.line(
    "bridge.equity",
    "Equity value",
    "EV - debt - leases - minority interest - preferred + cash + investments",
    enterpriseValue - debt - leases - minorityInterest - preferred + cash + investments,
    [
      "bridge.ev",
      "input.bridge.debt",
      "input.bridge.leases",
      "input.bridge.minorityInterest",
      "input.bridge.preferred",
      "input.bridge.cash",
      "input.bridge.investments",
    ],
  );

  const perShare = treasuryStockPrice(
    equityValue,
    b.shares.basic.value,
    b.shares.rsus.value,
    b.shares.options.map((o) => ({ count: o.count.value, strike: o.strike.value })),
  );
  if (perShare.ok) {
    const p = perShare.value;
    trace.line(
      "bridge.price",
      "Equity value per diluted share",
      "price solving price x diluted shares(price) = equity value",
      p.price,
      ["bridge.equity", "input.bridge.shares"],
    );
    trace.line(
      "bridge.diluted",
      "Diluted shares",
      "basic + RSUs + net option shares (treasury stock method) at that price",
      p.dilutedShares,
      ["input.bridge.shares", "bridge.price"],
    );
  }

  return ok({
    enterpriseValue,
    debt,
    leases,
    minorityInterest,
    preferred,
    cash,
    investments,
    equityValue,
    perShare,
    trace: trace.build(),
  });
}

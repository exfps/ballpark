import { err, ok, type Result } from "../errors/result";
import type { Model } from "../schema/model";
import { TraceBuilder, type TraceLine } from "../trace/trace";

export type WaccResult = {
  /** Beta used in the cost of equity, at the target capital structure. */
  leveredBeta: number;
  /** Target debt / equity implied by the target debt / capital weight. */
  debtToEquity: number;
  costOfEquity: number;
  afterTaxCostOfDebt: number;
  equityWeight: number;
  debtWeight: number;
  wacc: number;
  trace: TraceLine[];
};

/** Hamada: levered beta = unlevered beta x (1 + (1 - t) x D/E). */
export function relever(unleveredBeta: number, taxRate: number, debtToEquity: number): number {
  return unleveredBeta * (1 + (1 - taxRate) * debtToEquity);
}

/** Inverse of `relever`. */
export function unlever(leveredBeta: number, taxRate: number, debtToEquity: number): number {
  return leveredBeta / (1 + (1 - taxRate) * debtToEquity);
}

/**
 * Weighted average cost of capital by CAPM build-up, at the model's target
 * capital structure.
 *
 *   beta       : an "unlevered" input is relevered at the target D/E (Hamada);
 *                a "levered" input is used as entered and is assumed to
 *                already reflect the target structure
 *   cost of equity = risk-free + beta x ERP + size premium + country premium
 *   after-tax cost of debt = pre-tax cost of debt x (1 - tax rate)
 *   WACC = E/V x cost of equity + D/V x after-tax cost of debt
 *
 * The tax rate is the projection tax rate, treated as the marginal rate for
 * the debt tax shield.
 */
export function computeWacc(model: Model): Result<WaccResult> {
  const w = model.wacc;
  const t = model.assumptions.taxRate.value;
  const debtWeight = w.targetDebtToCapital.value;

  if (debtWeight >= 1) {
    return err(
      "INVALID_CAPITAL_STRUCTURE",
      `Target debt / capital must be below 100%, got ${debtWeight}. Equity would have no weight and D/E is undefined.`,
    );
  }
  const equityWeight = 1 - debtWeight;
  const debtToEquity = debtWeight / equityWeight;

  const trace = new TraceBuilder();
  trace.line("wacc.weights", "Debt / equity at target structure", "D/V / (1 - D/V)", debtToEquity, [
    "input.wacc.targetDebtToCapital",
  ]);

  const betaIn = w.beta.value.value;
  const leveredBeta =
    w.beta.kind === "unlevered"
      ? trace.line("wacc.beta", "Levered beta", "unlevered beta x (1 + (1 - tax) x D/E)", relever(betaIn, t, debtToEquity), [
          "input.wacc.beta",
          "input.assumptions.taxRate",
          "wacc.weights",
        ])
      : trace.line("wacc.beta", "Levered beta", "as entered, assumed to reflect the target structure", betaIn, [
          "input.wacc.beta",
        ]);

  const sizePremium = w.sizePremium?.value ?? 0;
  const countryPremium = w.countryRiskPremium?.value ?? 0;
  const costOfEquity = trace.line(
    "wacc.ke",
    "Cost of equity",
    "risk-free + beta x ERP + size premium + country premium",
    w.riskFree.value + leveredBeta * w.equityRiskPremium.value + sizePremium + countryPremium,
    [
      "input.wacc.riskFree",
      "wacc.beta",
      "input.wacc.equityRiskPremium",
      ...(w.sizePremium ? ["input.wacc.sizePremium"] : []),
      ...(w.countryRiskPremium ? ["input.wacc.countryRiskPremium"] : []),
    ],
  );
  const afterTaxCostOfDebt = trace.line(
    "wacc.kd",
    "After-tax cost of debt",
    "pre-tax cost of debt x (1 - tax rate)",
    w.preTaxCostOfDebt.value * (1 - t),
    ["input.wacc.preTaxCostOfDebt", "input.assumptions.taxRate"],
  );
  const wacc = trace.line(
    "wacc.wacc",
    "WACC",
    "E/V x cost of equity + D/V x after-tax cost of debt",
    equityWeight * costOfEquity + debtWeight * afterTaxCostOfDebt,
    ["wacc.ke", "wacc.kd", "input.wacc.targetDebtToCapital"],
  );

  return ok({
    leveredBeta,
    debtToEquity,
    costOfEquity,
    afterTaxCostOfDebt,
    equityWeight,
    debtWeight,
    wacc,
    trace: trace.build(),
  });
}

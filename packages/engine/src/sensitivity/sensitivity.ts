import { computeDcf } from "../dcf";
import { err, ok, type EngineError, type Result } from "../errors/result";
import type { Model } from "../schema/model";

export type SensitivityCell =
  | { ok: true; enterpriseValue: number; terminalValueShare: number }
  | { ok: false; error: EngineError };

export type SensitivityGrid = {
  method: "gordon" | "exit";
  /** Discount rates, one per row. */
  rates: number[];
  /** Terminal growth rates (gordon) or exit multiples (exit), one per column. */
  columns: number[];
  /** cells[row][column]. */
  cells: SensitivityCell[][];
};

/**
 * Enterprise value over a grid of discount rates and a second terminal input:
 * terminal growth for the Gordon method, exit multiple for the exit method.
 *
 * Each cell is a full run of computeDcf, so the grid can never disagree with the
 * main valuation. A cell that cannot be computed (for example growth at or above
 * the discount rate) carries its error and the rest of the grid is still filled.
 */
export function sensitivityGrid(
  model: Model,
  method: "gordon" | "exit",
  rates: readonly number[],
  columns: readonly number[],
): Result<SensitivityGrid> {
  if (rates.length === 0 || columns.length === 0) {
    return err("INVALID_AXIS", "Both axes need at least one value");
  }
  if (![...rates, ...columns].every(Number.isFinite)) {
    return err("INVALID_AXIS", "Axis values must be finite numbers");
  }
  const cells = rates.map((rate) =>
    columns.map((col): SensitivityCell => {
      const run = computeDcf(model, rate, method === "gordon" ? { terminalGrowth: col } : { exitMultiple: col });
      if (!run.ok) return { ok: false, error: run.error };
      const t = method === "gordon" ? run.value.gordon : run.value.exit;
      if (!t.ok) return { ok: false, error: t.error };
      return { ok: true, enterpriseValue: t.value.enterpriseValue, terminalValueShare: t.value.terminalValueShare };
    }),
  );
  return ok({ method, rates: [...rates], columns: [...columns], cells });
}

/**
 * Evenly spaced axis values centred on `centre`: centre +/- step x k. Values off
 * centre are rounded to 12 decimals so 0.13 - 0.01 does not come out as
 * 0.12000000000000001. The centre itself is returned unchanged.
 */
export function centredAxis(centre: number, step: number, stepsEachSide: number): number[] {
  const out: number[] = [];
  for (let k = -stepsEachSide; k <= stepsEachSide; k++) {
    // The centre is returned exactly so the middle cell of a grid is bit-for-bit the base case.
    out.push(k === 0 ? centre : Number((centre + step * k).toFixed(12)));
  }
  return out;
}

import { describe, expect, it } from "vitest";
import { centredAxis, computeDcf, sensitivityGrid } from "../src";
import { fromFlows } from "./from-flows";

/**
 * The model is the ICAN preparation-page example (see published-examples.test.ts):
 * FCFF 68, 74, 81, 88, 94, WACC 13%, growth 4%. The grid must agree with that
 * page's printed sensitivity rows and with the main valuation cell for cell.
 */
const model = fromFlows({ flows: [68, 74, 81, 88, 94], terminalGrowth: 0.04, debt: 150, cash: 0, exitMultiple: 8 });
const printed = (a: number, b: number) => Math.abs(a - b) < 0.05;

describe("centredAxis", () => {
  it("builds clean values without floating-point noise", () => {
    expect(centredAxis(0.13, 0.01, 2)).toEqual([0.11, 0.12, 0.13, 0.14, 0.15]);
    expect(centredAxis(0.04, 0.005, 1)).toEqual([0.035, 0.04, 0.045]);
  });
  it("returns the centre exactly, even when it is not a round number", () => {
    const wacc = 0.0795123456789012;
    expect(centredAxis(wacc, 0.005, 2)[2]).toBe(wacc);
  });
  it("returns just the centre for zero steps", () => {
    expect(centredAxis(0.1, 0.01, 0)).toEqual([0.1]);
  });
});

describe("Gordon grid", () => {
  const rates = [0.12, 0.13, 0.14];
  const growths = [0.03, 0.04, 0.05];
  const g = sensitivityGrid(model, "gordon", rates, growths);
  if (!g.ok) throw new Error(g.error.code);
  const cell = (r: number, c: number) => {
    const x = g.value.cells[r]![c]!;
    if (!x.ok) throw new Error(x.error.code);
    return x;
  };

  it("has one cell per rate and growth pair", () => {
    expect(g.value.cells).toHaveLength(3);
    g.value.cells.forEach((row) => expect(row).toHaveLength(3));
  });

  it("reproduces the printed sensitivity rows", () => {
    expect(printed(cell(0, 1).enterpriseValue, 980.0)).toBe(true); // 12%, 4%
    expect(printed(cell(1, 1).enterpriseValue, 868.8)).toBe(true); // 13%, 4%
    expect(printed(cell(2, 1).enterpriseValue, 779.9)).toBe(true); // 14%, 4%
    expect(printed(cell(1, 0).enterpriseValue, 804.8)).toBe(true); // 13%, 3%
    expect(printed(cell(1, 2).enterpriseValue, 948.9)).toBe(true); // 13%, 5%
  });

  it("agrees exactly with the main valuation for every cell", () => {
    rates.forEach((rate, i) =>
      growths.forEach((gr, j) => {
        const run = computeDcf(model, rate, { terminalGrowth: gr });
        if (!run.ok || !run.value.gordon.ok) throw new Error("main run failed");
        expect(cell(i, j).enterpriseValue).toBe(run.value.gordon.value.enterpriseValue);
        expect(cell(i, j).terminalValueShare).toBe(run.value.gordon.value.terminalValueShare);
      }),
    );
  });

  it("falls as the discount rate rises and rises with growth", () => {
    expect(cell(0, 1).enterpriseValue).toBeGreaterThan(cell(1, 1).enterpriseValue);
    expect(cell(1, 1).enterpriseValue).toBeGreaterThan(cell(2, 1).enterpriseValue);
    expect(cell(1, 0).enterpriseValue).toBeLessThan(cell(1, 1).enterpriseValue);
    expect(cell(1, 1).enterpriseValue).toBeLessThan(cell(1, 2).enterpriseValue);
  });

  it("puts an error in a cell where growth is not below the rate, and still fills the rest", () => {
    const bad = sensitivityGrid(model, "gordon", [0.04, 0.13], [0.04, 0.05]);
    if (!bad.ok) throw new Error(bad.error.code);
    const c00 = bad.value.cells[0]![0]!;
    expect(c00.ok).toBe(false);
    if (!c00.ok) expect(c00.error.code).toBe("GROWTH_NOT_BELOW_DISCOUNT_RATE");
    expect(bad.value.cells[1]![0]!.ok).toBe(true);
    expect(bad.value.cells[1]![1]!.ok).toBe(true);
  });
});

describe("exit-multiple grid", () => {
  it("matches the main valuation and rises with the multiple", () => {
    const g = sensitivityGrid(model, "exit", [0.13], [6, 8, 10]);
    if (!g.ok) throw new Error(g.error.code);
    const row = g.value.cells[0]!;
    const evs = row.map((x) => {
      if (!x.ok) throw new Error(x.error.code);
      return x.enterpriseValue;
    });
    expect(evs[0]!).toBeLessThan(evs[1]!);
    expect(evs[1]!).toBeLessThan(evs[2]!);
    const run = computeDcf(model, 0.13, { exitMultiple: 8 });
    if (!run.ok || !run.value.exit.ok) throw new Error("main run failed");
    expect(evs[1]).toBe(run.value.exit.value.enterpriseValue);
  });
});

describe("axis validation", () => {
  it("rejects an empty axis", () => {
    const r = sensitivityGrid(model, "gordon", [], [0.04]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe("INVALID_AXIS");
  });
  it("rejects a non-finite value", () => {
    const r = sensitivityGrid(model, "gordon", [0.13, Number.NaN], [0.04]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe("INVALID_AXIS");
  });
});

import { describe, expect, it } from "vitest";
import { isoDate, parseModel } from "../src";
import { validModel } from "./fixtures";

function issuePaths(input: unknown): string[] {
  const result = parseModel(input);
  if (result.ok) return [];
  return result.issues.map((i) => i.path);
}

describe("parseModel", () => {
  it("accepts a valid model", () => {
    const result = parseModel(validModel());
    expect(result.ok).toBe(true);
  });

  it("survives a JSON round trip", () => {
    const json = JSON.parse(JSON.stringify(validModel()));
    expect(parseModel(json).ok).toBe(true);
  });

  it("rejects the wrong schema version", () => {
    const m = { ...validModel(), schemaVersion: 2 };
    expect(parseModel(m).ok).toBe(false);
  });

  it("rejects input that is not an object", () => {
    expect(parseModel(null).ok).toBe(false);
    expect(parseModel("model").ok).toBe(false);
  });
});

describe("provenance", () => {
  it("rejects an empty source", () => {
    const m = validModel();
    m.wacc.riskFree.source = "";
    expect(issuePaths(m)).toContain("wacc.riskFree.source");
  });

  it("rejects a whitespace-only source", () => {
    const m = validModel();
    m.terminal.growth.source = "   ";
    expect(issuePaths(m)).toContain("terminal.growth.source");
  });

  it("rejects a missing asOf date", () => {
    const m = validModel();
    // @ts-expect-error deliberately removing a required field
    delete m.wacc.equityRiskPremium.asOf;
    expect(issuePaths(m)).toContain("wacc.equityRiskPremium.asOf");
  });

  it("rejects a malformed asOf date", () => {
    const m = validModel();
    m.assumptions.taxRate.asOf = "24/11/2026";
    expect(issuePaths(m)).toContain("assumptions.taxRate.asOf");
  });

  it("reports the path of a nested provenance failure", () => {
    const m = validModel();
    m.assumptions.revenueGrowth[1]!.source = "";
    expect(issuePaths(m)).toContain("assumptions.revenueGrowth.1.source");
  });
});

describe("isoDate", () => {
  it("accepts real dates, including a leap day", () => {
    expect(isoDate.safeParse("2026-11-24").success).toBe(true);
    expect(isoDate.safeParse("2028-02-29").success).toBe(true);
  });

  it("rejects dates that do not exist", () => {
    expect(isoDate.safeParse("2026-02-30").success).toBe(false);
    expect(isoDate.safeParse("2027-02-29").success).toBe(false);
    expect(isoDate.safeParse("2026-13-01").success).toBe(false);
  });

  it("rejects other formats", () => {
    expect(isoDate.safeParse("2026-1-5").success).toBe(false);
    expect(isoDate.safeParse("2026-11-24T00:00:00Z").success).toBe(false);
  });
});

describe("numeric validation", () => {
  it("rejects NaN and infinities", () => {
    const a = validModel();
    a.wacc.riskFree.value = Number.NaN;
    expect(issuePaths(a)).toContain("wacc.riskFree.value");

    const b = validModel();
    b.terminal.growth.value = Number.POSITIVE_INFINITY;
    expect(issuePaths(b)).toContain("terminal.growth.value");
  });

  it("rejects a debt weight above 1", () => {
    const m = validModel();
    m.wacc.targetDebtToCapital.value = 1.2;
    expect(issuePaths(m)).toContain("wacc.targetDebtToCapital.value");
  });

  it("rejects a tax rate below 0", () => {
    const m = validModel();
    m.assumptions.taxRate.value = -0.1;
    expect(issuePaths(m)).toContain("assumptions.taxRate.value");
  });

  it("rejects non-positive basic shares", () => {
    const m = validModel();
    m.bridge.shares.basic.value = 0;
    expect(issuePaths(m)).toContain("bridge.shares.basic.value");
  });

  it("allows negative peer net income", () => {
    const m = validModel();
    expect(m.comps.peers[1]!.netIncome.value).toBeLessThan(0);
    expect(parseModel(m).ok).toBe(true);
  });
});

describe("cross-field rules", () => {
  it("requires one growth entry per projection year", () => {
    const m = validModel();
    m.assumptions.revenueGrowth.pop();
    expect(issuePaths(m)).toContain("assumptions.revenueGrowth");
  });

  it("requires one margin entry per projection year", () => {
    const m = validModel();
    m.assumptions.ebitMargin.push(m.assumptions.ebitMargin[0]!);
    expect(issuePaths(m)).toContain("assumptions.ebitMargin");
  });

  it("rejects an excluded ticker that is not a peer", () => {
    const m = validModel();
    m.comps.excluded = ["NOPE"];
    expect(issuePaths(m)).toContain("comps.excluded.0");
  });

  it("accepts an excluded ticker that is a peer", () => {
    const m = validModel();
    m.comps.excluded = ["PR2"];
    expect(parseModel(m).ok).toBe(true);
  });

  it("rejects duplicate peer tickers", () => {
    const m = validModel();
    m.comps.peers[1]!.ticker = "PR1";
    expect(issuePaths(m)).toContain("comps.peers");
  });

  it("rejects a bad currency code and fiscal year end", () => {
    const m = validModel();
    m.meta.currency = "usd";
    m.meta.fiscalYearEnd = "Dec 31";
    const paths = issuePaths(m);
    expect(paths).toContain("meta.currency");
    expect(paths).toContain("meta.fiscalYearEnd");
  });
});

describe("historical net income", () => {
  it("is optional and, when given, must carry provenance", () => {
    const ok = validModel() as unknown as Record<string, any>;
    ok.historicals[0].netIncome = { value: 90, source: "Test", asOf: "2026-11-27" };
    expect(parseModel(ok).ok).toBe(true);
    const bad = validModel() as unknown as Record<string, any>;
    bad.historicals[0].netIncome = { value: 90, source: "", asOf: "2026-11-27" };
    expect(parseModel(bad).ok).toBe(false);
  });
});

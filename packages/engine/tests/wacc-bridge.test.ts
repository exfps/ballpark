import { describe, expect, it } from "vitest";
import {
  bridgeToEquity,
  computeDcf,
  computeWacc,
  parseModel,
  relever,
  treasuryStockPrice,
  unlever,
  type Model,
} from "../src";
import { validModel } from "./fixtures";

/**
 * Expected values come from an independent Python script. In particular the
 * treasury-method prices there are found by fixed-point iteration, while the
 * engine uses an exact piecewise-linear solution, so agreement is a real
 * cross-check of two different methods. All figures are fictional.
 */
const s = (value: number) => ({ value, source: "Test case (illustrative)", asOf: "2026-11-26" });
const D = 8;

type Opts = {
  beta?: { kind: "levered" | "unlevered"; value: number };
  size?: number;
  country?: number;
  debtToCapital?: number;
  options?: { count: number; strike: number }[];
  basic?: number;
  rsus?: number;
};

function build(o: Opts = {}): Model {
  const m = validModel() as unknown as Record<string, any>;
  m.historicals = [{ year: 2026, revenue: s(1000), ebit: s(200), da: s(50), capex: s(60) }];
  m.wacc.beta = { kind: o.beta?.kind ?? "levered", value: s(o.beta?.value ?? 1.0) };
  if (o.size !== undefined) m.wacc.sizePremium = s(o.size);
  if (o.country !== undefined) m.wacc.countryRiskPremium = s(o.country);
  m.wacc.targetDebtToCapital = s(o.debtToCapital ?? 0.2);
  m.bridge = {
    debt: s(200),
    leases: s(30),
    minorityInterest: s(20),
    preferred: s(10),
    cash: s(100),
    investments: s(50),
    shares: {
      basic: s(o.basic ?? 100),
      rsus: s(o.rsus ?? 2),
      options: (o.options ?? []).map((x) => ({ count: s(x.count), strike: s(x.strike) })),
    },
  };
  const parsed = parseModel(m);
  if (!parsed.ok) throw new Error(JSON.stringify(parsed.issues));
  return parsed.model;
}

function wacc(model: Model) {
  const r = computeWacc(model);
  if (!r.ok) throw new Error(r.error.code);
  return r.value;
}

function bridge(model: Model, ev: number) {
  const r = bridgeToEquity(model, ev);
  if (!r.ok) throw new Error(r.error.code);
  return r.value;
}

function perShare(model: Model, ev: number) {
  const p = bridge(model, ev).perShare;
  if (!p.ok) throw new Error(p.error.code);
  return p.value;
}

// Net debt-like items in `build`: 200 + 30 + 20 + 10 - 100 - 50 = 110.
const NET_ADJUSTMENT = 110;
const evFor = (equity: number) => equity + NET_ADJUSTMENT;
const THREE = [
  { count: 5, strike: 20 },
  { count: 10, strike: 30 },
  { count: 4, strike: 100 },
];

describe("WACC", () => {
  it("relevers an unlevered beta and adds size and country premiums", () => {
    // D/V 20% -> D/E 0.25; beta = 0.9 x (1 + 0.75 x 0.25) = 1.06875
    // Ke = 0.04 + 1.06875 x 0.05 + 0.01 + 0.005 = 0.1084375
    // Kd after tax = 0.05 x 0.75 = 0.0375; WACC = 0.8 x Ke + 0.2 x Kd
    const r = wacc(build({ beta: { kind: "unlevered", value: 0.9 }, size: 0.01, country: 0.005 }));
    expect(r.debtToEquity).toBeCloseTo(0.25, D);
    expect(r.leveredBeta).toBeCloseTo(1.06875, D);
    expect(r.costOfEquity).toBeCloseTo(0.1084375, D);
    expect(r.afterTaxCostOfDebt).toBeCloseTo(0.0375, D);
    expect(r.wacc).toBeCloseTo(0.09425, D);
    expect(r.equityWeight + r.debtWeight).toBeCloseTo(1, 12);
  });

  it("uses a levered beta as entered", () => {
    const r = wacc(build({ beta: { kind: "levered", value: 1.1 } }));
    expect(r.leveredBeta).toBe(1.1);
    expect(r.costOfEquity).toBeCloseTo(0.095, D);
    expect(r.wacc).toBeCloseTo(0.0835, D);
  });

  it("reduces to the cost of equity with no debt", () => {
    const r = wacc(build({ beta: { kind: "unlevered", value: 0.9 }, debtToCapital: 0 }));
    expect(r.leveredBeta).toBeCloseTo(0.9, D);
    expect(r.wacc).toBeCloseTo(0.085, D);
    expect(r.wacc).toBeCloseTo(r.costOfEquity, 12);
  });

  it("rejects a target capital structure of 100% debt", () => {
    const r = computeWacc(build({ debtToCapital: 1 }));
    expect(!r.ok && r.error.code).toBe("INVALID_CAPITAL_STRUCTURE");
  });

  it("unlever inverts relever", () => {
    expect(relever(0.9, 0.25, 0.25)).toBeCloseTo(1.06875, D);
    for (const de of [0, 0.1, 0.5, 1.5]) {
      expect(unlever(relever(0.8, 0.3, de), 0.3, de)).toBeCloseTo(0.8, 10);
    }
  });

  it("records a trace with unique ids and resolvable dependencies", () => {
    const r = wacc(build({ beta: { kind: "unlevered", value: 0.9 }, size: 0.01 }));
    const seen = new Set<string>();
    for (const line of r.trace) {
      expect(seen.has(line.id)).toBe(false);
      for (const dep of line.deps) {
        expect(dep.startsWith("input.") || seen.has(dep), `${line.id} -> ${dep}`).toBe(true);
      }
      seen.add(line.id);
    }
    expect(r.trace.find((l) => l.id === "wacc.wacc")?.value).toBe(r.wacc);
  });
});

describe("EV to equity bridge", () => {
  it("applies every adjustment with the right sign", () => {
    // 2318.961038961038 - 200 - 30 - 20 - 10 + 100 + 50
    const b = bridge(build(), 2318.961038961038);
    expect(b.equityValue).toBeCloseTo(2208.961038961038, D);
  });

  it("reports a negative equity value and refuses a per-share value", () => {
    const b = bridge(build(), 100); // 100 - 110
    expect(b.equityValue).toBeCloseTo(-10, D);
    expect(!b.perShare.ok && b.perShare.error.code).toBe("NON_POSITIVE_EQUITY_VALUE");
  });

  it("refuses a per-share value at exactly zero equity value", () => {
    const b = bridge(build(), 110);
    expect(b.equityValue).toBe(0);
    expect(b.perShare.ok).toBe(false);
  });

  it("rejects a non-finite enterprise value", () => {
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY]) {
      const r = bridgeToEquity(build(), bad);
      expect(!r.ok && r.error.code).toBe("INVALID_ENTERPRISE_VALUE");
    }
  });
});

describe("treasury stock method", () => {
  const EV = 2318.961038961038;

  it("with no options, divides by basic shares plus RSUs", () => {
    const p = perShare(build(), EV);
    expect(p.dilutedShares).toBe(102);
    expect(p.price).toBeCloseTo(21.65648077412782, D);
  });

  it("dilutes for one in-the-money option", () => {
    const p = perShare(build({ options: [{ count: 5, strike: 20 }] }), EV);
    expect(p.price).toBeCloseTo(21.579075130476994, D);
    expect(p.dilutedShares).toBeCloseTo(102.36588109567465, D);
    expect(p.options[0]!.inTheMoney).toBe(true);
    expect(p.options[0]!.netShares).toBeCloseTo(5 * (1 - 20 / p.price), D);
  });

  it("ignores options struck above the price", () => {
    const p = perShare(build({ options: THREE }), EV);
    expect(p.price).toBeCloseTo(21.579075130476994, D);
    expect(p.options.map((o) => o.inTheMoney)).toEqual([true, false, false]);
    expect(p.options[1]!.netShares).toBe(0);

    const otm = perShare(build({ options: [{ count: 8, strike: 500 }] }), EV);
    expect(otm.price).toBeCloseTo(21.65648077412782, D);
    expect(otm.dilutedShares).toBe(102);
  });

  it("handles a price below every strike", () => {
    const p = perShare(build({ options: THREE }), evFor(1500));
    expect(p.price).toBeCloseTo(14.705882352941176, D);
    expect(p.dilutedShares).toBe(102);
  });

  it("handles two tranches in the money", () => {
    const p = perShare(build({ options: THREE }), evFor(5000));
    expect(p.price).toBeCloseTo(46.15384615384615, D);
    expect(p.dilutedShares).toBeCloseTo(108.33333333333333, D);
    expect(p.options.map((o) => o.inTheMoney)).toEqual([true, true, false]);
  });

  it("handles every tranche in the money", () => {
    const p = perShare(build({ options: THREE }), evFor(20000));
    expect(p.price).toBeCloseTo(171.900826446281, D);
    expect(p.dilutedShares).toBeCloseTo(116.34615384615384, D);
    expect(p.options.every((o) => o.inTheMoney)).toBe(true);
  });

  it("handles tranches with equal strikes", () => {
    const opts = [
      { count: 5, strike: 20 },
      { count: 5, strike: 20 },
      { count: 10, strike: 30 },
    ];
    const p = perShare(build({ options: opts }), 2318.961038961038);
    expect(p.price).toBeCloseTo(21.508580705009265, D);
    expect(p.dilutedShares).toBeCloseTo(102.70138551943502, D);
  });

  it("counts a zero-strike option as a full share", () => {
    const p = perShare(build({ rsus: 0, options: [{ count: 10, strike: 0 }] }), 2318.961038961038);
    expect(p.dilutedShares).toBeCloseTo(110, D);
    expect(p.price).toBeCloseTo(20.08146399055489, D);
  });

  it("ignores an option with a zero count", () => {
    const p = perShare(build({ options: [{ count: 0, strike: 1 }] }), 2318.961038961038);
    expect(p.dilutedShares).toBe(102);
    expect(p.options[0]!.inTheMoney).toBe(false);
  });

  it("is self-consistent: price x diluted shares equals equity value", () => {
    for (const equity of [50, 800, 1500, 2208.96, 5000, 9000, 20000, 1e6]) {
      const p = perShare(build({ options: THREE }), evFor(equity));
      expect(p.price * p.dilutedShares).toBeCloseTo(equity, 6);
    }
  });

  it("price and diluted shares rise with equity value", () => {
    const equities = [100, 500, 1500, 2500, 5000, 8000, 20000];
    const ps = equities.map((e) => perShare(build({ options: THREE }), evFor(e)));
    for (let i = 1; i < ps.length; i++) {
      expect(ps[i]!.price).toBeGreaterThan(ps[i - 1]!.price);
      expect(ps[i]!.dilutedShares).toBeGreaterThanOrEqual(ps[i - 1]!.dilutedShares);
    }
  });

  it("does not depend on the order options are listed", () => {
    const a = perShare(build({ options: THREE }), evFor(5000));
    const b = perShare(build({ options: [...THREE].reverse() }), evFor(5000));
    expect(b.price).toBeCloseTo(a.price, 10);
    expect(b.dilutedShares).toBeCloseTo(a.dilutedShares, 10);
  });

  it("returns an error for non-positive equity value directly", () => {
    for (const bad of [0, -1, Number.NaN]) {
      const r = treasuryStockPrice(bad, 100, 0, []);
      expect(!r.ok && r.error.code).toBe("NON_POSITIVE_EQUITY_VALUE");
    }
  });
});

describe("bridge trace", () => {
  const b = bridge(build({ options: THREE }), 2318.961038961038);

  it("has unique ids and resolvable dependencies", () => {
    const seen = new Set<string>();
    for (const line of b.trace) {
      expect(seen.has(line.id)).toBe(false);
      for (const dep of line.deps) {
        expect(dep.startsWith("input.") || seen.has(dep), `${line.id} -> ${dep}`).toBe(true);
      }
      seen.add(line.id);
    }
  });

  it("agrees with the structured result", () => {
    const byId = new Map(b.trace.map((l) => [l.id, l.value]));
    expect(byId.get("bridge.equity")).toBe(b.equityValue);
    expect(b.perShare.ok && byId.get("bridge.price")).toBe(b.perShare.ok ? b.perShare.value.price : undefined);
  });
});

describe("WACC into DCF into bridge", () => {
  it("flows through end to end", () => {
    const model = build({ beta: { kind: "unlevered", value: 0.9 }, size: 0.01, country: 0.005, options: THREE });
    const w = wacc(model);
    const dcf = computeDcf(model, w.wacc);
    expect(dcf.ok).toBe(true);
    if (!dcf.ok || !dcf.value.gordon.ok) throw new Error("expected a Gordon valuation");

    expect(dcf.value.discountRate).toBe(w.wacc);
    const ev = dcf.value.gordon.value.enterpriseValue;
    const b = bridge(model, ev);
    expect(b.equityValue).toBeCloseTo(ev - NET_ADJUSTMENT, 8);
    const p = b.perShare;
    expect(p.ok && p.value.price * p.value.dilutedShares).toBeCloseTo(b.equityValue, 6);
  });
});

import { describe, expect, it } from "vitest";
import { computeComps, impliedFromComps, parseModel, percentile, summarise, type Model } from "../src";
import { validModel } from "./fixtures";

/**
 * Expected values come from an independent Python script (statistics module and
 * its own quartile function) applied to these fictional peers. Nothing here is
 * market data.
 */
const s = (value: number) => ({ value, source: "Test peer (fictional)", asOf: "2026-11-27" });

type P = [string, number, number, number, number, number, number, number, number, number];
// ticker, price, shares, debt, cash, minority, preferred, ebitda, sales, net income
const PEERS: P[] = [
  ["AAA", 30, 80, 150, 50, 0, 0, 200, 900, 90],
  ["BBB", 25, 120, 300, 60, 0, 0, 260, 1300, -10],
  ["CCC", 50, 40, 100, 20, 10, 5, 90, 400, 35],
  ["DDD", 12, 300, 500, 100, 0, 0, -20, 700, -50],
  ["EEE", 80, 25, 0, 150, 0, 0, 110, 500, 60],
  ["FFF", 20, 100, 200, 30, 0, 0, 150, 800, 40],
];

function build(peers: P[] = PEERS, excluded: string[] = ["FFF"]): Model {
  const m = validModel() as unknown as Record<string, any>;
  m.comps = {
    peers: peers.map(([ticker, price, shares, debt, cash, minority, preferred, ebitda, sales, ni]) => ({
      name: `Peer ${ticker}`,
      ticker,
      price: s(price),
      sharesOutstanding: s(shares),
      debt: s(debt),
      cash: s(cash),
      minorityInterest: s(minority),
      preferred: s(preferred),
      ebitda: s(ebitda),
      sales: s(sales),
      netIncome: s(ni),
    })),
    excluded,
  };
  const parsed = parseModel(m);
  if (!parsed.ok) throw new Error(JSON.stringify(parsed.issues));
  return parsed.model;
}

const D = 5;
const val = (r: { ok: boolean } & Record<string, any>) => {
  if (!r.ok) throw new Error(r.error.code);
  return r.value;
};

describe("peer multiples", () => {
  const c = computeComps(build());
  const row = (t: string) => c.peers.find((p) => p.ticker === t)!;

  it("computes market cap and enterprise value, including minority interest and preferred", () => {
    expect(row("AAA").marketCap).toBe(2400);
    expect(row("AAA").enterpriseValue).toBe(2500);
    expect(row("CCC").enterpriseValue).toBe(2000 + 100 + 10 + 5 - 20); // 2095
    expect(row("EEE").enterpriseValue).toBe(1850); // net cash
  });

  it("computes the three multiples", () => {
    const m = row("AAA").multiples;
    expect(val(m.evToEbitda as any)).toBeCloseTo(12.5, D);
    expect(val(m.evToSales as any)).toBeCloseTo(2.777778, D);
    expect(val(m.priceToEarnings as any)).toBeCloseTo(26.666667, D);
  });

  it("records a non-positive denominator as a reason, never a number", () => {
    expect(row("BBB").multiples.priceToEarnings).toEqual({ ok: false, reason: "NON_POSITIVE_DENOMINATOR" });
    expect(row("DDD").multiples.evToEbitda).toEqual({ ok: false, reason: "NON_POSITIVE_DENOMINATOR" });
    expect(row("DDD").multiples.priceToEarnings).toEqual({ ok: false, reason: "NON_POSITIVE_DENOMINATOR" });
    // the same peer still has a usable EV/Sales
    expect(val(row("DDD").multiples.evToSales as any)).toBeCloseTo(5.714286, D);
  });

  it("treats a zero denominator as unusable, not as an infinite multiple", () => {
    const zero = computeComps(build([["ZZZ", 10, 10, 0, 0, 0, 0, 0, 0, 0]], []));
    const m = zero.peers[0]!.multiples;
    for (const k of ["evToEbitda", "evToSales", "priceToEarnings"] as const) {
      expect(m[k]).toEqual({ ok: false, reason: "NON_POSITIVE_DENOMINATOR" });
    }
  });

  it("marks excluded peers but still shows their multiples", () => {
    expect(row("FFF").excluded).toBe(true);
    expect(val(row("FFF").multiples.evToEbitda as any)).toBeCloseTo(14.466667, D);
    expect(row("AAA").excluded).toBe(false);
  });
});

describe("summary statistics", () => {
  const c = computeComps(build());

  it("EV/EBITDA excludes the negative-EBITDA peer and the user-excluded peer", () => {
    const st = val(c.stats.evToEbitda as any);
    expect(st.count).toBe(4);
    expect(st.mean).toBeCloseTo(16.264375, D);
    expect(st.median).toBeCloseTo(14.659091, D);
    expect(st.min).toBeCloseTo(12.461538, D);
    expect(st.max).toBeCloseTo(23.277778, D);
    expect(st.q1).toBeCloseTo(12.490385, D);
    expect(st.q3).toBeCloseTo(18.433081, D);
  });

  it("EV/Sales uses five peers", () => {
    const st = val(c.stats.evToSales as any);
    expect(st.count).toBe(5);
    expect(st.mean).toBeCloseTo(3.984374, D);
    expect(st.median).toBeCloseTo(3.7, D);
    expect(st.q1).toBeCloseTo(2.777778, D);
    expect(st.q3).toBeCloseTo(5.2375, D);
  });

  it("P/E uses the three peers with positive earnings", () => {
    const st = val(c.stats.priceToEarnings as any);
    expect(st.count).toBe(3);
    expect(st.mean).toBeCloseTo(39.047619, D);
    expect(st.median).toBeCloseTo(33.333333, D);
    expect(st.q1).toBeCloseTo(30.0, D);
    expect(st.q3).toBeCloseTo(45.238095, D);
  });

  it("returns NO_VALID_MULTIPLES instead of a number when no peer qualifies", () => {
    const only = computeComps(build([PEERS[3] as P], []));
    const r = only.stats.evToEbitda;
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe("NO_VALID_MULTIPLES");
  });

  it("handles a single peer: every statistic equals its multiple", () => {
    const one = val(computeComps(build([PEERS[0] as P], [])).stats.evToEbitda as any);
    expect(one).toMatchObject({ count: 1, mean: 12.5, median: 12.5, min: 12.5, max: 12.5, q1: 12.5, q3: 12.5 });
  });

  it("percentile interpolates like Excel PERCENTILE.INC", () => {
    expect(percentile([1, 2, 3, 4], 0.5)).toBe(2.5);
    expect(percentile([1, 2, 3, 4], 0.25)).toBeCloseTo(1.75, 12);
    expect(percentile([10], 0.75)).toBe(10);
    expect(percentile([1, 2, 3, 4, 5], 1)).toBe(5);
  });

  it("is not affected by the order the peers are listed in", () => {
    const rev = computeComps(build([...PEERS].reverse()));
    expect(val(rev.stats.evToEbitda as any)).toEqual(val(c.stats.evToEbitda as any));
  });

  it("summarise rejects an empty list as a value", () => {
    expect(summarise([]).ok).toBe(false);
  });
});

describe("implied valuation of the target", () => {
  const c = computeComps(build());

  it("applies 25th, median and 75th percentile multiples to the target's metrics", () => {
    const v = impliedFromComps(c, { ebitda: 100, sales: 800, netIncome: 40 });
    const ev = val(v.evFromEbitda as any);
    expect(ev.low).toBeCloseTo(1249.0385, 3);
    expect(ev.median).toBeCloseTo(1465.9091, 3);
    expect(ev.high).toBeCloseTo(1843.3081, 3);
    const s2 = val(v.evFromSales as any);
    expect(s2.median).toBeCloseTo(2960, 6);
    const pe = val(v.equityFromEarnings as any);
    expect(pe.median).toBeCloseTo(1333.3333, 3);
  });

  it("refuses to apply a multiple to a non-positive target metric", () => {
    const v = impliedFromComps(c, { ebitda: -5, sales: 800, netIncome: 0 });
    expect(v.evFromEbitda.ok).toBe(false);
    expect(v.equityFromEarnings.ok).toBe(false);
    expect(v.evFromSales.ok).toBe(true);
    if (!v.evFromEbitda.ok) expect(v.evFromEbitda.error.code).toBe("NON_POSITIVE_DENOMINATOR");
  });

  it("passes through NO_VALID_MULTIPLES", () => {
    const empty = computeComps(build([PEERS[3] as P], []));
    const v = impliedFromComps(empty, { ebitda: 100, sales: 800, netIncome: 40 });
    expect(v.evFromEbitda.ok).toBe(false);
    if (!v.evFromEbitda.ok) expect(v.evFromEbitda.error.code).toBe("NO_VALID_MULTIPLES");
  });
});

describe("schema cross-checks", () => {
  it("rejects an excluded ticker that is not a peer", () => {
    const m = validModel() as unknown as Record<string, any>;
    m.comps.excluded = ["NOPE"];
    expect(parseModel(m).ok).toBe(false);
  });
});

describe("peer dilution (treasury stock method at the peer's price)", () => {
  // Hand case: price 40, 100 basic shares, 5 RSUs.
  // Options: 20 @ 30 in the money -> 20 x (1 - 30/40) = 5 net shares;
  //          10 @ 50 out of the money -> 0; 8 @ 40 at the money -> 0.
  // Diluted shares 110, market cap 4,400. Debt 200, cash 100 -> EV 4,500.
  // EBITDA 450 -> 10.0x; sales 1,500 -> 3.0x; net income 220 -> 20.0x.
  const withDilution = (extra: Record<string, unknown>) => {
    const m = validModel() as unknown as Record<string, any>;
    m.comps = {
      peers: [
        {
          name: "Peer GGG",
          ticker: "GGG",
          price: s(40),
          sharesOutstanding: s(100),
          debt: s(200),
          cash: s(100),
          ebitda: s(450),
          sales: s(1500),
          netIncome: s(220),
          ...extra,
        },
      ],
      excluded: [],
    };
    const parsed = parseModel(m);
    if (!parsed.ok) throw new Error(JSON.stringify(parsed.issues));
    return computeComps(parsed.model).peers[0]!;
  };

  it("uses basic shares when no dilution data is given", () => {
    const r = withDilution({});
    expect(r.diluted).toBe(false);
    expect(r.shares).toBe(100);
    expect(r.marketCap).toBe(4000);
    expect(r.enterpriseValue).toBe(4100);
  });

  it("adds RSUs in full and only in-the-money options, net of buyback", () => {
    const r = withDilution({
      rsus: s(5),
      options: [
        { count: s(20), strike: s(30) },
        { count: s(10), strike: s(50) },
        { count: s(8), strike: s(40) },
      ],
    });
    expect(r.diluted).toBe(true);
    expect(r.shares).toBeCloseTo(110, 12);
    expect(r.marketCap).toBeCloseTo(4400, 9);
    expect(r.enterpriseValue).toBeCloseTo(4500, 9);
    expect(val(r.multiples.evToEbitda as any)).toBeCloseTo(10, 9);
    expect(val(r.multiples.evToSales as any)).toBeCloseTo(3, 9);
    expect(val(r.multiples.priceToEarnings as any)).toBeCloseTo(20, 9);
  });

  it("counts RSUs alone as dilution", () => {
    const r = withDilution({ rsus: s(10) });
    expect(r.diluted).toBe(true);
    expect(r.shares).toBe(110);
  });

  it("treats an empty option list as supplied data with no dilution", () => {
    const r = withDilution({ options: [] });
    expect(r.diluted).toBe(true);
    expect(r.shares).toBe(100);
  });
});

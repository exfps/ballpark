import { describe, expect, it } from "vitest";
import { fmtDate, fmtMultiple, fmtNumber, fmtPct, fmtPrice } from "../lib/format";

describe("number formatting", () => {
  it("puts negatives in parentheses and groups thousands", () => {
    expect(fmtNumber(11697.4)).toBe("11,697");
    expect(fmtNumber(-188.2)).toBe("(188)");
    expect(fmtNumber(1234.5678, 2)).toBe("1,234.57");
  });
  it("never shows a negative zero", () => {
    expect(fmtNumber(-0.2)).toBe("0");
    expect(fmtNumber(-0.0004, 2)).toBe("0.00");
    expect(fmtPct(-0.00001)).toBe("0.0%");
  });
  it("shows a dash for missing or non-finite values", () => {
    for (const v of [null, undefined, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(fmtNumber(v)).toBe("—");
      expect(fmtPct(v)).toBe("—");
      expect(fmtMultiple(v)).toBe("—");
    }
  });
  it("formats percentages, multiples, prices and dates", () => {
    expect(fmtPct(0.0795, 2)).toBe("7.95%");
    expect(fmtPct(-0.05)).toBe("(5.0%)");
    expect(fmtMultiple(10.94)).toBe("10.9x");
    expect(fmtPrice(24.8)).toBe("24.80");
    expect(fmtDate("2026-12-31")).toBe("31 Dec 2026");
    expect(fmtDate("not a date")).toBe("not a date");
  });
});

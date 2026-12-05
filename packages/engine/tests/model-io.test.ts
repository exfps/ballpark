import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { MAX_MODEL_BYTES, evaluate, modelFileName, readModelText, writeModelText } from "../src";

const exampleText = readFileSync(resolve(__dirname, "../../../examples/colgate-palmolive.json"), "utf8");
const SAMPLE_INPUT = JSON.parse(exampleText);

function loadDefault() {
  const r = readModelText(exampleText);
  if (!r.ok) throw new Error(r.problems.join("; "));
  return r.model;
}

describe("readModelText", () => {
  it("round-trips the sample model without changing the valuation", () => {
    const model = loadDefault();
    const back = readModelText(writeModelText(model));
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(back.model).toEqual(model);
    const a = evaluate(model, { method: "gordon", rateOverride: null });
    const b = evaluate(back.model, { method: "gordon", rateOverride: null });
    expect(a.ok && b.ok).toBe(true);
    if (a.ok && b.ok) expect(b.value.perShare).toBe(a.value.perShare);
  });

  it("reports text that is not JSON", () => {
    const r = readModelText("{ not json");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problems[0]).toMatch(/not valid JSON/);
  });

  it("reports schema problems with their paths", () => {
    const bad = JSON.parse(JSON.stringify(SAMPLE_INPUT));
    bad.terminal.growth.value = "high";
    const r = readModelText(JSON.stringify(bad));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problems.some((p) => p.startsWith("terminal.growth.value"))).toBe(true);
  });

  it("rejects an input that lacks provenance", () => {
    const bad = JSON.parse(JSON.stringify(SAMPLE_INPUT));
    delete bad.wacc.riskFree.source;
    const r = readModelText(JSON.stringify(bad));
    expect(r.ok).toBe(false);
  });

  it("caps how many problems are listed", () => {
    const r = readModelText(JSON.stringify({ schemaVersion: 1 }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problems.length).toBeLessThanOrEqual(9);
  });

  it("rejects an oversized file without parsing it", () => {
    const r = readModelText(" ".repeat(MAX_MODEL_BYTES + 1));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problems[0]).toMatch(/1 MB/);
  });

  it("rejects JSON that is not an object", () => {
    expect(readModelText("[]").ok).toBe(false);
    expect(readModelText("null").ok).toBe(false);
  });
});

describe("modelFileName", () => {
  it("builds a slug from the company name and valuation date", () => {
    expect(modelFileName(loadDefault())).toBe("colgate-palmolive-company-2026-12-03.json");
  });
});

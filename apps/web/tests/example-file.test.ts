import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { readModelText, writeModelText } from "@ballpark/engine";
import { loadSample } from "../lib/sample-model";

const file = resolve(__dirname, "../../../examples/sample-model.json");

describe("examples/sample-model.json", () => {
  it("loads and matches the built-in sample", () => {
    const r = readModelText(readFileSync(file, "utf8"));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.model).toEqual(loadSample());
  });

  it("is the exact output of the saver, so it never drifts", () => {
    expect(readFileSync(file, "utf8")).toBe(writeModelText(loadSample()));
  });
});

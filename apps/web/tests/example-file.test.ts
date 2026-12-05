import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { readModelText, writeModelText } from "@ballpark/engine";
import { loadDefault } from "../lib/default-model";

const file = resolve(__dirname, "../../../examples/colgate-palmolive.json");

describe("examples/colgate-palmolive.json", () => {
  it("loads and matches the built-in model", () => {
    const r = readModelText(readFileSync(file, "utf8"));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.model).toEqual(loadDefault());
  });

  it("is the exact output of the saver, so it never drifts", () => {
    expect(readFileSync(file, "utf8")).toBe(writeModelText(loadDefault()));
  });
});

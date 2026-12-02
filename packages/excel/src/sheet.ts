import type { Worksheet } from "exceljs";

/** A cached formula result. `{ error }` is an Excel error such as "#N/A". */
export type Cached = number | string | boolean | { error: string } | null;

export const NA: Cached = { error: "#N/A" };

export type Style = {
  fmt?: string;
  bold?: boolean;
  /** Blue font: a value the user is meant to change. */
  input?: boolean;
  align?: "left" | "right" | "center";
  wrap?: boolean;
};

export const FMT = {
  money: "#,##0.0;(#,##0.0);-",
  money0: "#,##0;(#,##0);-",
  price: "#,##0.00",
  pct: "0.00%",
  pct1: "0.0%",
  factor: "0.0000",
  years: "0.000",
  multiple: '0.0"x"',
  count: "#,##0.000",
  date: "yyyy-mm-dd",
  int: "0",
} as const;

/** Excel's serial number for a calendar date given as YYYY-MM-DD. */
export function excelSerial(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 86_400_000);
}

/** Column number (1-based) to letters: 1 -> A, 27 -> AA. */
export function col(n: number): string {
  let s = "";
  let k = n;
  while (k > 0) {
    const r = (k - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    k = Math.floor((k - 1) / 26);
  }
  return s;
}

/** Wraps a worksheet so every write says whether it is a value or a formula. */
export class Sheet {
  constructor(
    readonly ws: Worksheet,
    private readonly withResults: boolean,
  ) {}

  private style(addr: string, s: Style | undefined) {
    const c = this.ws.getCell(addr);
    if (s?.fmt) c.numFmt = s.fmt;
    const font: Record<string, unknown> = {};
    if (s?.bold) font.bold = true;
    if (s?.input) font.color = { argb: "FF0000FF" };
    if (Object.keys(font).length > 0) c.font = font;
    if (s?.align || s?.wrap) {
      c.alignment = {
        ...(s.align ? { horizontal: s.align } : {}),
        ...(s.wrap ? { wrapText: true, vertical: "top" as const } : {}),
      };
    }
  }

  /** A constant: text, number or date serial. */
  v(addr: string, value: number | string | boolean | null, s?: Style) {
    this.ws.getCell(addr).value = value;
    this.style(addr, s);
  }

  /** A formula, with its cached result so viewers that do not recalculate still show numbers. */
  f(addr: string, formula: string, result: Cached | undefined, s?: Style) {
    const cell = this.ws.getCell(addr);
    const clean = formula.startsWith("=") ? formula.slice(1) : formula;
    if (!this.withResults || result === undefined) {
      cell.value = { formula: clean } as never;
    } else {
      cell.value = { formula: clean, result } as never;
    }
    this.style(addr, s);
  }

  heading(addr: string, text: string) {
    this.v(addr, text, { bold: true });
    this.ws.getCell(addr).border = { bottom: { style: "thin" } };
  }

  widths(list: number[]) {
    list.forEach((w, i) => {
      this.ws.getColumn(i + 1).width = w;
    });
  }
}

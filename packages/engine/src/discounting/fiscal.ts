import { err, ok, type Result } from "../errors/result";

const MS_PER_DAY = 86_400_000;

type Ymd = { y: number; m: number; d: number };

function parse(date: string): Ymd {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  return { y, m, d };
}

function format({ y, m, d }: Ymd): string {
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** Fiscal year end falling in calendar year `y`. A day that does not exist (02-29) clamps to month end. */
export function fiscalYearEndIn(y: number, fiscalYearEnd: string): string {
  const [mm, dd] = fiscalYearEnd.split("-").map(Number) as [number, number];
  return format({ y, m: mm, d: Math.min(dd, daysInMonth(y, mm)) });
}

export function daysBetween(from: string, to: string): number {
  const a = parse(from);
  const b = parse(to);
  return Math.round((Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d)) / MS_PER_DAY);
}

export type FiscalPosition = {
  /** First fiscal year end strictly after the valuation date. */
  firstYearEnd: string;
  /** Fiscal year end before that one. */
  previousYearEnd: string;
  /** Calendar year of `firstYearEnd`; the first projected fiscal year. */
  firstProjectedYear: number;
  /** Share of the first fiscal year remaining after the valuation date, in (0, 1]. */
  stubFraction: number;
};

/**
 * Locate the valuation date within the fiscal calendar. The first projected
 * year ends on the first fiscal year end strictly after the valuation date, so
 * a valuation dated exactly on a year end values a full first year (stub = 1).
 */
export function fiscalPosition(valuationDate: string, fiscalYearEnd: string): Result<FiscalPosition> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valuationDate) || !/^\d{2}-\d{2}$/.test(fiscalYearEnd)) {
    return err("INVALID_DATE", "Valuation date must be YYYY-MM-DD and fiscal year end MM-DD");
  }
  const { y } = parse(valuationDate);
  let first = fiscalYearEndIn(y, fiscalYearEnd);
  if (daysBetween(valuationDate, first) <= 0) {
    first = fiscalYearEndIn(y + 1, fiscalYearEnd);
  }
  const firstYear = parse(first).y;
  const previous = fiscalYearEndIn(firstYear - 1, fiscalYearEnd);
  const stubFraction = daysBetween(valuationDate, first) / daysBetween(previous, first);
  return ok({
    firstYearEnd: first,
    previousYearEnd: previous,
    firstProjectedYear: firstYear,
    stubFraction,
  });
}

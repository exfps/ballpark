/** Number formatting. Negatives in parentheses, a dash for missing values. */
const DASH = "—";

export function fmtNumber(n: number | null | undefined, digits = 0): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return DASH;
  const body = Math.abs(n).toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  // Avoid "(0)" for values that round to zero.
  const isZero = Number(Math.abs(n).toFixed(digits)) === 0;
  return n < 0 && !isZero ? `(${body})` : body;
}

export function fmtPct(n: number | null | undefined, digits = 1): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return DASH;
  const v = n * 100;
  const body = Math.abs(v).toFixed(digits);
  const isZero = Number(body) === 0;
  return v < 0 && !isZero ? `(${body}%)` : `${body}%`;
}

/** A signed percentage for a gap: +12.3% or -12.3%, never in brackets. */
export function fmtGap(n: number | null | undefined, digits = 1): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return DASH;
  const body = Math.abs(n * 100).toFixed(digits);
  if (Number(body) === 0) return `${body}%`;
  return `${n < 0 ? "\u2212" : "+"}${body}%`;
}

export function fmtMultiple(n: number | null | undefined, digits = 1): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return DASH;
  return `${n.toFixed(digits)}x`;
}

export function fmtPrice(n: number | null | undefined): string {
  return fmtNumber(n, 2);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-12-31" -> "31 Dec 2026". Returns the input unchanged if it is not an ISO date. */
export function fmtDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  const month = MONTHS[Number(m[2]) - 1];
  return month ? `${Number(m[3])} ${month} ${m[1]}` : iso;
}

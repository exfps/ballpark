import { z } from "zod";

/** Calendar date in ISO format, YYYY-MM-DD, and a real date (2026-02-30 is rejected). */
export const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected a date in YYYY-MM-DD format")
  .refine((s) => {
    const [y, m, d] = s.split("-").map(Number) as [number, number, number];
    const date = new Date(Date.UTC(y, m - 1, d));
    return (
      date.getUTCFullYear() === y &&
      date.getUTCMonth() === m - 1 &&
      date.getUTCDate() === d
    );
  }, "Not a real calendar date");

/** Free-text source label. Must contain something other than whitespace. */
const sourceLabel = z
  .string()
  .refine((s) => s.trim().length > 0, "Source must not be empty");

/**
 * Provenance wrapper used for every model input: the value, where it came
 * from, and the date it applies to or was retrieved. A model containing an
 * input with a blank source or an invalid date fails validation.
 */
export function sourced<T extends z.ZodTypeAny>(value: T) {
  return z.object({
    value,
    source: sourceLabel,
    asOf: isoDate,
    note: z.string().optional(),
  });
}

export type Sourced<T> = {
  value: T;
  source: string;
  asOf: string;
  note?: string | undefined;
};

/** Numeric input with provenance. Rejects NaN and infinities. */
export const sourcedNumber = sourced(z.number().finite());

import { parseModel, type Model, type ValidationIssue } from "@valuation-studio/engine";

export type EditResult = { ok: true; model: Model } | { ok: false; issues: ValidationIssue[] };

/**
 * Apply an edit to a copy of the model and validate the result against the
 * schema. The caller keeps the previous model when the edit is rejected, so an
 * invalid entry can never reach the engine.
 */
export function edit(model: Model, change: (draft: Model) => void): EditResult {
  const draft = JSON.parse(JSON.stringify(model)) as Model;
  change(draft);
  const parsed = parseModel(draft);
  return parsed.ok ? { ok: true, model: parsed.model } : { ok: false, issues: parsed.issues };
}

/**
 * Stamp an edited input so its provenance says it was changed by the user. The
 * previous source and date are kept in the note, so the origin is not lost.
 */
export function userEdited(
  field: { source: string; asOf: string; value: number; note?: string | undefined },
  value: number,
  today: string,
): void {
  const previous = field.source.startsWith("Entered in the interface")
    ? (field.note ?? "")
    : `Previously: ${field.source}, ${field.asOf}`;
  field.value = value;
  field.source = "Entered in the interface";
  field.asOf = today;
  if (previous) field.note = previous;
}

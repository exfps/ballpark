import { parseModel, type Model } from "@ballpark/engine";

export type LoadResult = { ok: true; model: Model } | { ok: false; problems: string[] };

/** Largest file the loader will read. A real model is a few tens of kilobytes. */
export const MAX_MODEL_BYTES = 1_000_000;

const MAX_PROBLEMS_SHOWN = 8;

/**
 * Turn the text of a model file into a validated model. Every failure comes
 * back as a list of readable problems, never an exception, so the interface can
 * show them and keep the model that is already loaded.
 */
export function readModelText(text: string): LoadResult {
  if (text.length > MAX_MODEL_BYTES) {
    return { ok: false, problems: ["The file is larger than 1 MB, which is far more than a model needs."] };
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    const detail = e instanceof Error ? e.message : "unknown error";
    return { ok: false, problems: [`The file is not valid JSON (${detail}).`] };
  }
  const parsed = parseModel(raw);
  if (parsed.ok) return { ok: true, model: parsed.model };

  const lines = parsed.issues.map((i) => (i.path ? `${i.path}: ${i.message}` : i.message));
  const shown = lines.slice(0, MAX_PROBLEMS_SHOWN);
  if (lines.length > shown.length) shown.push(`...and ${lines.length - shown.length} more.`);
  return { ok: false, problems: shown };
}

/** The model as pretty-printed JSON, the same shape the loader accepts. */
export function writeModelText(model: Model): string {
  return `${JSON.stringify(model, null, 2)}\n`;
}

/** A safe file name such as "meridian-industrial-group-2026-12-31.json". */
export function modelFileName(model: Model): string {
  const slug = model.meta.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${slug || "model"}-${model.meta.valuationDate}.json`;
}

/** The same name as the JSON file, for the Excel export. */
export function workbookFileName(model: Model): string {
  return modelFileName(model).replace(/\.json$/, ".xlsx");
}

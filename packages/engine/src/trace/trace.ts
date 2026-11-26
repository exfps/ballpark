/**
 * Line-item trace. Every calculated number is recorded with a stable id, a
 * label, the formula in words, and the ids of what it depends on. Dependencies
 * either name another trace line or an input path prefixed with "input.".
 * This is the audit trail shown to the user, and the structure a later Excel
 * exporter can follow.
 */
export type TraceLine = {
  id: string;
  label: string;
  formula: string;
  value: number;
  deps: string[];
};

export class TraceBuilder {
  private readonly lines: TraceLine[] = [];
  private readonly values = new Map<string, number>();

  /** Record a line and return its value so calls can be chained into calculations. */
  line(id: string, label: string, formula: string, value: number, deps: string[] = []): number {
    if (this.values.has(id)) {
      throw new Error(`Duplicate trace id: ${id}`);
    }
    this.values.set(id, value);
    this.lines.push({ id, label, formula, value, deps });
    return value;
  }

  build(): TraceLine[] {
    return [...this.lines];
  }
}

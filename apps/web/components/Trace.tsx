import type { TraceLine } from "@ballpark/engine";
import { fmtNumber } from "../lib/format";

export function Trace({ lines }: { lines: TraceLine[] }) {
  return (
    <section id="audit" aria-labelledby="audit-h">
      <h2 id="audit-h">Audit trail</h2>
      <details className="trace">
        <summary>Show {lines.length} lines (formula and dependencies for each; inputs appear as input.*)</summary>
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th>Id</th>
                <th className="left">Line</th>
                <th className="left">Formula</th>
                <th>Value</th>
                <th className="left">Depends on</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l) => (
                <tr key={l.id}>
                  <td className="left">{l.id}</td>
                  <td className="left">{l.label}</td>
                  <td className="formula">{l.formula}</td>
                  <td>{fmtNumber(l.value, 4)}</td>
                  <td className="formula">{l.deps.join(", ") || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

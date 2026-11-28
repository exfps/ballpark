"use client";
import { useState } from "react";
import type { Controls, Evaluation } from "../lib/valuation";
import { fmtMultiple, fmtNumber, fmtPct, fmtPrice } from "../lib/format";
import { Section, Segmented } from "./ui";

export function Sensitivity({ ev, controls }: { ev: Evaluation; controls: Controls }) {
  const [view, setView] = useState<"ev" | "share">("share");
  const g = ev.grid;
  const isGordon = controls.method === "gordon";
  const colLabel = (c: number) => (isGordon ? fmtPct(c, 1) : fmtMultiple(c, 1));
  return (
    <Section
      id="sensitivity"
      title="Sensitivity"
    >
      <Segmented<"ev" | "share">
        label="Sensitivity measure"
        value={view}
        onChange={setView}
        options={[
          { value: "share", label: "Per share" },
          { value: "ev", label: "Enterprise value" },
        ]}
      />
      <div className="tablewrap" style={{ marginTop: 12 }}>
        <table>
          <thead>
            <tr>
              <th />
              <th colSpan={g.columns.length} style={{ textAlign: "center" }}>
                {isGordon ? "Perpetual growth rate" : "Exit multiple (EV/EBITDA)"}
              </th>
            </tr>
            <tr>
              <th>Discount rate</th>
              {g.columns.map((c, j) => (
                <th key={j}>{colLabel(c)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {g.rates.map((r, i) => (
              <tr key={i}>
                <td>{fmtPct(r, 2)}</td>
                {g.cells[i]!.map((cell, j) => {
                  const base = i === 2 && j === 2;
                  if (!cell.ok) return <td key={j} className="muted" title={cell.code}>n/m</td>;
                  const v = view === "share" ? cell.perShare : cell.enterpriseValue;
                  return (
                    <td key={j} className={base ? "hl" : undefined}>
                      {view === "share" ? fmtPrice(v) : fmtNumber(v)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="note">
        {view === "share" ? "Value per share." : "Enterprise value."} The centre cell is the base case and equals the headline figure. n/m: not meaningful, for example growth at or above the discount rate. Each cell is a full valuation run.
        {ev.grid.cells[2]?.[2]?.ok ? ` Terminal value share at the base case: ${fmtPct((ev.grid.cells[2]![2] as { terminalValueShare: number }).terminalValueShare)}.` : ""}
      </p>
    </Section>
  );
}

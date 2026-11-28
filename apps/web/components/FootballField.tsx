import type { FootballRow } from "../lib/valuation";
import { fmtPrice } from "../lib/format";
import { Section } from "./ui";

/** Smallest "nice" step (1, 2, 5 x 10^n) that gives about `target` intervals over the span. */
function niceStep(span: number, target = 6): number {
  const raw = span / target;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const f = raw / mag;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * mag;
}

export function FootballField({ rows, base }: { rows: FootballRow[]; base: number | null }) {
  if (rows.length === 0) {
    return (
      <Section id="football" title="Football field">
        <p className="note">No range could be computed for the current inputs.</p>
      </Section>
    );
  }
  const values = rows.flatMap((r) => [r.low, r.high]).concat(base !== null ? [base] : []);
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const step = niceStep(Math.max(rawMax - rawMin, 1));
  const min = Math.floor((rawMin - step * 0.3) / step) * step;
  const max = Math.ceil((rawMax + step * 0.3) / step) * step;

  const W = 960;
  const labelW = 250;
  const padR = 24;
  const rowH = 52;
  const top = 32;
  const H = top + rows.length * rowH + 40;
  const x = (v: number) => labelW + ((v - min) / (max - min)) * (W - labelW - padR);
  const ticks: number[] = [];
  for (let t = Math.ceil(min / step) * step; t <= max + 1e-9; t += step) ticks.push(t);

  return (
    <Section
      id="football"
      title="Football field"
      deck="Value per share under each method. Bars span the range shown under each label; ticks mark the median or base case. The dashed line is the headline DCF value."
    >
      <svg className="ff" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Football field chart of value per share by method" style={{ width: "100%", height: "auto" }}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={top} y2={top + rows.length * rowH} stroke="var(--hair)" />
            <text x={x(t)} y={top + rows.length * rowH + 18} textAnchor="middle" fontSize="11" fill="var(--ink-2)">
              {fmtPrice(t)}
            </text>
          </g>
        ))}
        {rows.map((r, i) => {
          const y = top + i * rowH;
          return (
            <g key={r.id}>
              <text x={0} y={y + 20} fontSize="13.5" fontWeight="600" fill="var(--ink)">{r.label}</text>
              <text x={0} y={y + 37} fontSize="11" fill="var(--ink-3)">{r.detail}</text>
              <rect x={x(r.low)} y={y + 12} width={Math.max(x(r.high) - x(r.low), 2)} height={22} fill="var(--ink)" />
              {r.mid !== null ? <rect x={x(r.mid) - 1.5} y={y + 8} width={3} height={30} fill="var(--accent)" /> : null}
              <text x={x(r.low) - 6} y={y + 28} textAnchor="end" fontSize="11.5" fill="var(--ink)">{fmtPrice(r.low)}</text>
              <text x={x(r.high) + 6} y={y + 28} textAnchor="start" fontSize="11.5" fill="var(--ink)">{fmtPrice(r.high)}</text>
            </g>
          );
        })}
        {base !== null ? (
          <g>
            <line x1={x(base)} x2={x(base)} y1={top - 6} y2={top + rows.length * rowH} stroke="var(--accent)" strokeWidth="1.5" strokeDasharray="5 4" />
            <text x={x(base)} y={top - 8} textAnchor="middle" fontSize="11" fontWeight="600" fill="var(--accent)">DCF {fmtPrice(base)}</text>
          </g>
        ) : null}
      </svg>
      <p className="note">
        DCF ranges cover the inner 3 x 3 of the sensitivity grid (discount rate and the terminal input one step each way). Peer ranges are the 25th to 75th percentile of the included peers. The ranges are not confidence intervals.
      </p>
    </Section>
  );
}

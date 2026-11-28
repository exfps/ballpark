"use client";
import type { Model } from "@valuation-studio/engine";
import type { Evaluation } from "../lib/valuation";
import { fmtMultiple, fmtNumber, fmtPct } from "../lib/format";
import { Section } from "./ui";

type M = { ok: true; value: number } | { ok: false; reason: string };
const mult = (m: M) => (m.ok ? fmtMultiple(m.value) : "n/m");

export function Comps({
  ev,
  model,
  onToggleExcluded,
}: {
  ev: Evaluation;
  model: Model;
  onToggleExcluded: (ticker: string) => void;
}) {
  const stats = ev.comps.stats;
  const rows: { label: string; pick: (s: { mean: number; median: number; q1: number; q3: number; min: number; max: number }) => number }[] = [
    { label: "75th percentile", pick: (s) => s.q3 },
    { label: "Mean", pick: (s) => s.mean },
    { label: "Median", pick: (s) => s.median },
    { label: "25th percentile", pick: (s) => s.q1 },
  ];
  const cell = (k: "evToEbitda" | "evToSales" | "priceToEarnings", pick: (s: any) => number) => {
    const r = stats[k];
    return r.ok ? fmtMultiple(pick(r.value)) : "—";
  };
  const count = (k: "evToEbitda" | "evToSales" | "priceToEarnings") => {
    const r = stats[k];
    return r.ok ? String(r.value.count) : "0";
  };
  const peerSrc = (t: string) => model.comps.peers.find((p) => p.ticker === t);
  return (
    <Section
      id="peers"
      title="Comparable companies"
      deck="Trading multiples of listed peers. Untick a peer to leave it out of the statistics; its row stays visible. Size and margin are shown beside each multiple because peers are rarely like-for-like."
    >
      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              <th>Peer</th>
              <th>Use</th>
              <th>Market cap</th>
              <th>EV</th>
              <th>EBITDA margin</th>
              <th>EV/EBITDA</th>
              <th>EV/Sales</th>
              <th>P/E</th>
            </tr>
          </thead>
          <tbody>
            {ev.comps.peers.map((p) => {
              const src = peerSrc(p.ticker);
              const margin = src && src.sales.value > 0 ? src.ebitda.value / src.sales.value : null;
              return (
                <tr key={p.ticker} className={p.excluded ? "muted" : undefined}>
                  <td className="left">
                    {p.name} <span className="note">({p.ticker}){p.diluted ? " · diluted" : ""}</span>
                  </td>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Include ${p.name} in statistics`}
                      checked={!p.excluded}
                      onChange={() => onToggleExcluded(p.ticker)}
                    />
                  </td>
                  <td>{fmtNumber(p.marketCap)}</td>
                  <td>{fmtNumber(p.enterpriseValue)}</td>
                  <td>{fmtPct(margin)}</td>
                  <td>{mult(p.multiples.evToEbitda)}</td>
                  <td>{mult(p.multiples.evToSales)}</td>
                  <td>{mult(p.multiples.priceToEarnings)}</td>
                </tr>
              );
            })}
            {rows.map((r, i) => (
              <tr key={r.label} className={i === 0 ? "total" : "sub"} style={i === 0 ? { borderTop: "1px solid var(--ink)" } : undefined}>
                <td className="left">{r.label}</td>
                <td />
                <td />
                <td />
                <td />
                <td>{cell("evToEbitda", r.pick)}</td>
                <td>{cell("evToSales", r.pick)}</td>
                <td>{cell("priceToEarnings", r.pick)}</td>
              </tr>
            ))}
            <tr className="sub">
              <td className="left">Peers used</td>
              <td />
              <td />
              <td />
              <td />
              <td>{count("evToEbitda")}</td>
              <td>{count("evToSales")}</td>
              <td>{count("priceToEarnings")}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="note">
        n/m: the denominator is zero or negative, so that peer is left out of that multiple only. Peer market caps use basic shares unless the peer carries option and RSU data. Peer figures are entered by the user; nothing here is live market data.
      </p>
      <h3>{model.meta.name} at peer multiples</h3>
      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              <th>Basis</th>
              <th>Target metric ({ev.target.year})</th>
              <th>25th pct</th>
              <th>Median</th>
              <th>75th pct</th>
            </tr>
          </thead>
          <tbody>
            {(
              [
                ["EV/EBITDA, implied enterprise value", ev.target.ebitda, ev.implied.evFromEbitda],
                ["EV/Sales, implied enterprise value", ev.target.sales, ev.implied.evFromSales],
                ["P/E, implied equity value", ev.target.netIncome, ev.implied.equityFromEarnings],
              ] as const
            ).map(([label, metric, r]) => (
              <tr key={label}>
                <td className="left">{label}</td>
                <td>{metric === null ? "—" : fmtNumber(metric)}</td>
                <td>{r.ok ? fmtNumber(r.value.low) : "—"}</td>
                <td>{r.ok ? fmtNumber(r.value.median) : "—"}</td>
                <td>{r.ok ? fmtNumber(r.value.high) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

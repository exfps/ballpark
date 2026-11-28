import type { Model } from "@valuation-studio/engine";
import type { Controls, Evaluation } from "../lib/valuation";
import { fmtMultiple, fmtNumber, fmtPct, fmtPrice } from "../lib/format";
import { Section } from "./ui";

export function Projections({ ev, model }: { ev: Evaluation; model: Model }) {
  const yrs = ev.dcf.years;
  const first = ev.dcf.fiscal;
  const prevRev = (i: number) => (i === 0 ? null : yrs[i - 1]?.revenue ?? null);
  const stub = first.stubFraction !== 1;
  return (
    <Section
      id="projections"
      title="Projected cash flows"
      deck={`Unlevered free cash flow, ${model.meta.currency} ${model.meta.unit}. Revenue to EBIT to NOPAT, then add back D&A and subtract capex and the change in working capital.`}
    >
      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              <th>Fiscal year</th>
              {yrs.map((y) => (
                <th key={y.year}>{y.year}E</th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Revenue</td>
              {yrs.map((y) => (
                <td key={y.year}>{fmtNumber(y.revenue)}</td>
              ))}
            </tr>
            <tr className="sub">
              <td>Growth</td>
              {yrs.map((y, i) => {
                const p = prevRev(i);
                const base = i === 0 ? model.historicals.find((h) => h.year === y.year - 1)?.revenue.value : p;
                return <td key={y.year}>{base ? fmtPct(y.revenue / base - 1) : "—"}</td>;
              })}
            </tr>
            <tr>
              <td>EBITDA</td>
              {yrs.map((y) => (
                <td key={y.year}>{fmtNumber(y.ebitda)}</td>
              ))}
            </tr>
            <tr>
              <td>EBIT</td>
              {yrs.map((y) => (
                <td key={y.year}>{fmtNumber(y.ebit)}</td>
              ))}
            </tr>
            <tr className="sub">
              <td>Taxes</td>
              {yrs.map((y) => (
                <td key={y.year}>{fmtNumber(-y.taxes)}</td>
              ))}
            </tr>
            <tr>
              <td>NOPAT</td>
              {yrs.map((y) => (
                <td key={y.year}>{fmtNumber(y.nopat)}</td>
              ))}
            </tr>
            <tr className="sub">
              <td>Plus D&amp;A</td>
              {yrs.map((y) => (
                <td key={y.year}>{fmtNumber(y.da)}</td>
              ))}
            </tr>
            <tr className="sub">
              <td>Less capex</td>
              {yrs.map((y) => (
                <td key={y.year}>{fmtNumber(-y.capex)}</td>
              ))}
            </tr>
            <tr className="sub">
              <td>Less change in working capital</td>
              {yrs.map((y) => (
                <td key={y.year}>{fmtNumber(-y.deltaNwc)}</td>
              ))}
            </tr>
            <tr className="total">
              <td>Unlevered free cash flow</td>
              {yrs.map((y) => (
                <td key={y.year}>{fmtNumber(y.ufcf)}</td>
              ))}
            </tr>
            {stub ? (
              <tr className="sub">
                <td>Counted after valuation date ({fmtPct(first.stubFraction, 1)} of year 1)</td>
                {yrs.map((y) => (
                  <td key={y.year}>{fmtNumber(y.cashFlow)}</td>
                ))}
              </tr>
            ) : null}
            <tr className="sub">
              <td>Years from valuation date</td>
              {yrs.map((y) => (
                <td key={y.year}>{y.time.toFixed(2)}</td>
              ))}
            </tr>
            <tr className="sub">
              <td>Discount factor</td>
              {yrs.map((y) => (
                <td key={y.year}>{y.discountFactor.toFixed(4)}</td>
              ))}
            </tr>
            <tr className="total">
              <td>Present value</td>
              {yrs.map((y) => (
                <td key={y.year}>{fmtNumber(y.presentValue)}</td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="note">
        Sum of present values: {fmtNumber(ev.dcf.pvOfCashFlows)}. Discounting is {ev.dcf.midYearConvention ? "mid-year" : "end-of-year"}.
        Taxes are charged on positive EBIT only; a loss earns no tax credit.
      </p>
    </Section>
  );
}

export function TerminalValue({ ev, controls }: { ev: Evaluation; controls: Controls }) {
  const gordon = controls.method === "gordon" ? ev.terminal : ev.otherTerminal.ok ? ev.otherTerminal.value : null;
  const exit = controls.method === "exit" ? ev.terminal : ev.otherTerminal.ok ? ev.otherTerminal.value : null;
  const otherErr = ev.otherTerminal.ok ? null : ev.otherTerminal.message;
  const cols: { key: string; title: string; t: typeof gordon; selected: boolean }[] = [
    { key: "gordon", title: "Perpetual growth", t: gordon, selected: controls.method === "gordon" },
    { key: "exit", title: "Exit multiple", t: exit, selected: controls.method === "exit" },
  ];
  return (
    <Section
      id="terminal"
      title="Terminal value, cross-checked"
      deck="Both methods are always computed. Each one implies a value for the other's assumption, which is the quickest test of whether the terminal assumptions are consistent."
    >
      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              <th />
              {cols.map((c) => (
                <th key={c.key}>
                  {c.title}
                  {c.selected ? " (selected)" : ""}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Terminal value at final year-end</td>
              {cols.map((c) => (
                <td key={c.key}>{c.t ? fmtNumber(c.t.terminalValue) : "—"}</td>
              ))}
            </tr>
            <tr>
              <td>Present value of terminal value</td>
              {cols.map((c) => (
                <td key={c.key}>{c.t ? fmtNumber(c.t.pvTerminalValue) : "—"}</td>
              ))}
            </tr>
            <tr>
              <td>Enterprise value</td>
              {cols.map((c) => (
                <td key={c.key}>{c.t ? fmtNumber(c.t.enterpriseValue) : "—"}</td>
              ))}
            </tr>
            <tr className="total">
              <td>Terminal value share of EV</td>
              {cols.map((c) => (
                <td key={c.key}>{c.t ? fmtPct(c.t.terminalValueShare) : "—"}</td>
              ))}
            </tr>
            <tr>
              <td>Implied exit multiple (TV / final-year EBITDA)</td>
              {cols.map((c) => (
                <td key={c.key}>{c.t ? fmtMultiple(c.t.impliedExitMultiple) : "—"}</td>
              ))}
            </tr>
            <tr>
              <td>Implied perpetual growth</td>
              {cols.map((c) => (
                <td key={c.key}>{c.t ? fmtPct(c.t.impliedGrowth, 2) : "—"}</td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      {otherErr ? <p className="warn">The other method cannot be computed: {otherErr}</p> : null}
      <p className="note">
        When most of the value sits in the terminal period, the valuation is mostly an opinion about the long run. Read the share above before the headline number.
      </p>
    </Section>
  );
}

export function Bridge({ ev, model }: { ev: Evaluation; model: Model }) {
  const b = ev.bridge;
  const sh = b.perShare.ok ? b.perShare.value : null;
  const row = (label: string, v: number, sign: 1 | -1) => (
    <tr className="sub">
      <td>{sign === -1 ? "Less" : "Plus"} {label}</td>
      <td>{fmtNumber(sign * v)}</td>
    </tr>
  );
  return (
    <Section
      id="bridge"
      title="From enterprise value to a share price"
      deck="Claims ahead of shareholders come off; cash comes on. Dilution is solved at the price it produces, using the treasury stock method."
    >
      <div className="tablewrap">
        <table>
          <tbody>
            <tr>
              <td>Enterprise value</td>
              <td>{fmtNumber(b.enterpriseValue)}</td>
            </tr>
            {row("debt", b.debt, -1)}
            {row("leases", b.leases, -1)}
            {row("minority interest", b.minorityInterest, -1)}
            {row("preferred stock", b.preferred, -1)}
            {row("cash", b.cash, 1)}
            {row("investments", b.investments, 1)}
            <tr className="total">
              <td>Equity value</td>
              <td>{fmtNumber(b.equityValue)}</td>
            </tr>
            <tr className="sub">
              <td>Basic shares</td>
              <td>{fmtNumber(model.bridge.shares.basic.value, 1)}</td>
            </tr>
            <tr className="sub">
              <td>Plus RSUs</td>
              <td>{fmtNumber(sh?.rsus ?? model.bridge.shares.rsus.value, 1)}</td>
            </tr>
            <tr className="sub">
              <td>Plus net new shares from in-the-money options</td>
              <td>{sh ? fmtNumber(sh.optionNetShares, 2) : "—"}</td>
            </tr>
            <tr>
              <td>Diluted shares</td>
              <td>{sh ? fmtNumber(sh.dilutedShares, 2) : "—"}</td>
            </tr>
            <tr className="total">
              <td>Value per share</td>
              <td>{fmtPrice(ev.perShare)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      {ev.perShareNote ? <p className="warn">{ev.perShareNote}</p> : null}
    </Section>
  );
}

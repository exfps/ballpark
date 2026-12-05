import type { Model } from "@ballpark/engine";
import type { Controls, Evaluation } from "@ballpark/engine";
import { fmtGap, fmtMultiple, fmtNumber, fmtPct, fmtPrice } from "../lib/format";

/**
 * Always visible. Terminal value share and the implied cross-check are shown
 * here on purpose, so a valuation can never be read without them.
 */
export function KeyFigures({ ev, controls, model }: { ev: Evaluation; controls: Controls; model: Model }) {
  const t = ev.terminal;
  const isGordon = controls.method === "gordon";
  return (
    <div className="keybar" role="region" aria-label="Key figures">
      <div className="wrap keygrid">
        <div className="key primary">
          <div className="label">Enterprise value</div>
          <div className="value num">{fmtNumber(t.enterpriseValue)}</div>
          <div className="sub">{model.meta.currency} {model.meta.unit} &middot; at {fmtPct(ev.rate, 2)} {ev.rateSource === "wacc" ? "WACC" : "(override)"}</div>
        </div>
        <div className="key">
          <div className="label">Equity value</div>
          <div className="value num">{fmtNumber(ev.bridge.equityValue)}</div>
          <div className="sub">after net debt and other claims</div>
        </div>
        <div className="key primary">
          <div className="label">Value per share</div>
          <div className="value num">{fmtPrice(ev.perShare)}</div>
          <div className="sub">{ev.perShare === null ? (ev.perShareNote ?? "not meaningful") : "diluted, treasury stock method"}</div>
        </div>
        {ev.market ? (
          <div className="key">
            <div className="label">Market price</div>
            <div className="value num">{fmtPrice(ev.market.price)}</div>
            <div className="sub">
              {ev.market.gapToPrice === null
                ? "no DCF value per share to compare"
                : `DCF value is ${fmtGap(ev.market.gapToPrice)} against it`}
            </div>
          </div>
        ) : null}
        <div className="key">
          <div className="label">Terminal value share of EV</div>
          <div className="value num">{fmtPct(t.terminalValueShare, 1)}</div>
          <div className="sub">PV of terminal value / enterprise value</div>
        </div>
        <div className="key">
          <div className="label">{isGordon ? "Implied exit multiple" : "Implied perpetual growth"}</div>
          <div className="value num">{isGordon ? fmtMultiple(t.impliedExitMultiple) : fmtPct(t.impliedGrowth, 2)}</div>
          <div className="sub">{isGordon ? "terminal value / final-year EBITDA" : "growth that reproduces this terminal value"}</div>
        </div>
      </div>
    </div>
  );
}

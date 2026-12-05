import type { ReactNode } from "react";
import type { Evaluation, Model } from "@ballpark/engine";
import { fmtDate, fmtGap, fmtPrice } from "../lib/format";

export function Masthead({
  model,
  ev,
  loadedName,
  actions,
}: {
  model: Model;
  ev: Evaluation | null;
  loadedName: string | null;
  actions: ReactNode;
}) {
  const m = model.meta;
  const mk = ev?.market ?? null;
  return (
    <header className="head">
      <div className="wrap headrow">
        <div className="brand">
          <span className="wordmark">Ballpark</span>
          <span className="tagline">DCF and comparable-company valuation</span>
        </div>
        <div className="filerow">{actions}</div>
      </div>
      <div className="wrap titlerow">
        <div>
          <h1>
            {m.name}
            {m.ticker ? <span className="ticker">{m.ticker}</span> : null}
          </h1>
          <div className="meta">
            <span>Valued {fmtDate(m.valuationDate)}</span>
            <span>Fiscal year end {m.fiscalYearEnd}</span>
            <span>{m.currency}, {m.unit}</span>
            {loadedName ? <span>Loaded from {loadedName}</span> : null}
          </div>
        </div>
        {mk ? (
          <div className="quote" title={`${mk.source}, ${mk.asOf}`}>
            <div className="qprice num">{fmtPrice(mk.price)}</div>
            <div className="qsub">
              Market price, {fmtDate(mk.asOf)}
              {mk.gapToPrice !== null ? (
                <>
                  {" "}&middot; DCF is <b className={mk.gapToPrice >= 0 ? "pos" : "neg"}>{fmtGap(mk.gapToPrice)}</b>
                </>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </header>
  );
}

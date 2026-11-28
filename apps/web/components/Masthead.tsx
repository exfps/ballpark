import type { Model } from "@valuation-studio/engine";
import { fmtDate } from "../lib/format";

export function Masthead({ model, sample }: { model: Model; sample: boolean }) {
  const m = model.meta;
  return (
    <header className="wrap">
      <div className="topbar">
        <span>Valuation workbench &middot; {m.currency}, {m.unit}</span>
        {sample ? <span className="tag">Illustrative sample &middot; fictional figures</span> : <span>User model</span>}
      </div>
      <div className="masthead">
        <h1>The Valuation Studio</h1>
        <div className="tagline">Discounted cash flow and comparable companies, with every number traceable to its source.</div>
      </div>
      <div className="rule-double" aria-hidden="true" />
      <div className="subline">
        <span><b>{m.name}</b>{m.ticker ? ` (${m.ticker})` : ""}</span>
        <span>Valuation date <b>{fmtDate(m.valuationDate)}</b></span>
        <span>Fiscal year end <b>{m.fiscalYearEnd}</b></span>
        <span>Research tool &middot; not investment advice</span>
      </div>
    </header>
  );
}

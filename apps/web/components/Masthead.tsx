import type { ReactNode } from "react";
import type { Model } from "@ballpark/engine";
import { fmtDate } from "../lib/format";

export function Masthead({
  model,
  sample,
  loadedName,
  actions,
}: {
  model: Model;
  sample: boolean;
  loadedName: string | null;
  actions: ReactNode;
}) {
  const m = model.meta;
  return (
    <header className="wrap">
      <div className="topbar">
        <span>Valuation workbench &middot; {m.currency}, {m.unit}</span>
        {sample ? <span className="tag">Illustrative sample &middot; fictional figures</span> : <span>Loaded from {loadedName}</span>}
      </div>
      <div className="filerow">{actions}</div>
      <div className="masthead">
        <h1>Ballpark</h1>
        <div className="tagline">A DCF and comparable-company valuation tool. Every input carries its source and date.</div>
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

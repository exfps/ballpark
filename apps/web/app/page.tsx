"use client";
import { useMemo, useState } from "react";
import type { Model } from "@valuation-studio/engine";
import { Assumptions } from "../components/Assumptions";
import { Comps } from "../components/Comps";
import { FootballField } from "../components/FootballField";
import { KeyFigures } from "../components/KeyFigures";
import { Masthead } from "../components/Masthead";
import { Sensitivity } from "../components/Sensitivity";
import { Trace } from "../components/Trace";
import { Bridge, Projections, TerminalValue } from "../components/ValuationSections";
import { edit } from "../lib/edit";
import { loadSample } from "../lib/sample-model";
import { evaluate, type Controls } from "../lib/valuation";

export default function Page() {
  const [model, setModel] = useState<Model>(() => loadSample());
  const [controls, setControls] = useState<Controls>({ method: "gordon", rateOverride: null });
  const [rejected, setRejected] = useState<string | null>(null);

  const result = useMemo(() => evaluate(model, controls), [model, controls]);

  const apply = (change: (draft: Model) => void) => {
    const r = edit(model, change);
    if (r.ok) {
      setModel(r.model);
      setRejected(null);
    } else {
      setRejected(r.issues.map((i) => `${i.path}: ${i.message}`).join("; "));
    }
  };

  const toggleExcluded = (ticker: string) =>
    apply((d) => {
      const set = new Set(d.comps.excluded);
      if (set.has(ticker)) set.delete(ticker);
      else set.add(ticker);
      d.comps.excluded = [...set];
    });

  const waccValue = result.ok ? (result.value.waccResult?.wacc ?? null) : null;
  const firstYear = result.ok ? (result.value.dcf.years[0]?.year ?? 0) : (model.historicals.reduce((m, h) => Math.max(m, h.year), 0) + 1);

  return (
    <>
      <Masthead model={model} sample />
      {result.ok ? <KeyFigures ev={result.value} controls={controls} model={model} /> : null}
      <div className="wrap layout">
        <Assumptions
          model={model}
          controls={controls}
          waccValue={waccValue}
          onControls={setControls}
          onModel={apply}
          firstYear={firstYear}
        />
        <main className="main">
          {rejected ? <p className="err" role="alert">That entry was rejected: {rejected}</p> : null}
          {result.ok ? (
            <>
              {result.value.waccResult ? (
                <p className="note" style={{ marginTop: 0 }}>
                  WACC {(result.value.waccResult.wacc * 100).toFixed(2)}% from cost of equity {(result.value.waccResult.costOfEquity * 100).toFixed(2)}% (beta {result.value.waccResult.leveredBeta.toFixed(2)}) and after-tax cost of debt {(result.value.waccResult.afterTaxCostOfDebt * 100).toFixed(2)}% at {(result.value.waccResult.debtWeight * 100).toFixed(0)}% debt.
                </p>
              ) : null}
              <Projections ev={result.value} model={model} />
              <TerminalValue ev={result.value} controls={controls} />
              <Bridge ev={result.value} model={model} />
              <Sensitivity ev={result.value} controls={controls} />
              <Comps ev={result.value} model={model} onToggleExcluded={toggleExcluded} />
              <FootballField rows={result.value.football} base={result.value.perShare} />
              <Trace lines={result.value.trace} />
            </>
          ) : (
            <p className="warn" role="alert">
              This valuation cannot be computed: {result.message} ({result.code}). Adjust the assumptions on the left.
            </p>
          )}
          <footer className="foot">
            <p>
              <b>What this is.</b> A research and analytical tool. It is not investment advice and does not predict returns. Outputs depend entirely on the assumptions entered, and the figures in this sample are invented.
            </p>
            <p>
              <b>Method.</b> Unlevered free cash flow discounted at WACC; terminal value by perpetual growth or exit multiple, both always computed. Dilution by the treasury stock method. Formulas and limitations are in docs/methodology.md.
            </p>
          </footer>
        </main>
      </div>
    </>
  );
}

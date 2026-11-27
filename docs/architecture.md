# Architecture

Status: design document. `schema/`, `projections/`, `discounting/`, `terminal/`, `wacc/`, `bridge/`, `comps/`, `sensitivity/`, `trace/`, `errors/` and `dcf.ts` are implemented.

## Principles

- The engine is a pure TypeScript package with no UI dependencies, no I/O and no randomness. The valuation date is an input, never read from the clock.
- Every input carries provenance: `{ value, source, asOf }`.
- Errors are values, not exceptions. An impossible model (for example terminal growth at or above WACC) returns a typed error instead of `NaN` or a nonsense number.
- The DCF core returns a line-item trace: an id, a label, the formula text, the value and the ids it depends on. This is the audit trail in the interface and the structure a later Excel exporter can follow.

## Engine modules (planned unless marked)

```
packages/engine/src/
  schema/        Zod schemas, provenance type, model type      (implemented)
  projections/   revenue -> EBIT -> NOPAT -> UFCF                (implemented)
  wacc/          CAPM build-up, unlever / relever beta           (implemented)
  discounting/   periods, mid-year convention, stub period       (implemented)
  terminal/      Gordon growth, exit multiple, implied cross-checks (implemented)
  bridge/        EV -> equity value, treasury stock method      (implemented)
  comps/         multiples and summary statistics                (implemented)
  sensitivity/   WACC x terminal growth or exit multiple grid    (implemented)
  trace/         line-item trace                                 (implemented)
  errors/        typed error results                             (implemented)
  dcf.ts         computeDcf: ties the modules together           (implemented)
```

## Persistence

No database. A model is a versioned JSON document validated against the schema on load.

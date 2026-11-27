# Changelog

All notable changes are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added
- Repository scaffold: pnpm workspace, TypeScript base configuration, CI workflow, MIT licence.
- `packages/engine`: versioned model schema with provenance on every input.
- DCF core: projections, unlevered free cash flow, mid-year and stub-period discounting, Gordon growth and exit-multiple terminal values with implied-multiple and implied-growth cross-checks.
- Line-item trace and typed errors for the DCF core.
- `settings.midYearConvention` in the model schema.
- Methodology document with formulas and a worked example.
- WACC by CAPM build-up with beta relevering, optional size and country premiums.
- Enterprise value to equity value bridge and value per diluted share by the treasury stock method, solved exactly.
- Tests reproducing printed results from three published worked examples (OpenStax Mayweather, an ICAN preparation page, LIUC Lesson 10), with sources and licences recorded in `docs/methodology.md`.
- Comparable-company module: peer multiples (EV/EBITDA, EV/Sales, P/E), summary statistics and implied values for a target.
- Sensitivity grids over discount rate x terminal growth and discount rate x exit multiple, checked against printed rows from a published example.
- Optional RSU and option data on peers, so peer market caps can be diluted by the treasury stock method.

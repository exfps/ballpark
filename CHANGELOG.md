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

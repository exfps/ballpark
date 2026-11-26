# valuation-studio

An open-source studio for corporate valuation: a discounted cash flow (DCF) model and a comparable-company analysis, built around a calculation engine that is tested separately from any interface.

> **Status: early development.** The data model and the DCF core exist (projections, discounting, terminal value). WACC, the equity bridge, comparable companies, sensitivity tables and the web interface do not exist yet. This README describes what is implemented today and lists what is planned under [Roadmap](#roadmap).

## Problem

Valuations built in spreadsheets tend to mix inputs, logic and outputs in the same cells, and rarely record where a number came from. That makes them hard to audit and hard to reproduce. valuation-studio keeps assumptions, calculations and outputs separate, and requires every input to carry a source and a date.

Intended users: finance students and junior analysts.

## What exists today

- A versioned model schema (`packages/engine/src/schema`) written with [Zod](https://zod.dev).
- A provenance type: every input is `{ value, source, asOf }`, and validation rejects an input with an empty source or an invalid date.
- `computeDcf`: projections, unlevered free cash flow, discounting with a mid-year toggle and stub-period handling, and terminal value by Gordon growth and by exit multiple. It reports terminal value share of enterprise value and the implied exit multiple and growth rate.
- A line-item trace: every calculated number is recorded with its formula and the lines it depends on.
- Errors as values: an impossible model (for example terminal growth at or above the discount rate) returns a typed error, never NaN.
- 54 unit tests (Vitest). DCF expected values come from an independent script applying the formulas in [docs/methodology.md](docs/methodology.md); they are not yet checked against published worked examples.

The discount rate is a parameter of `computeDcf`. Building it from CAPM inputs (WACC) is the next milestone.

## Technology stack

TypeScript (strict), Zod, Vitest, pnpm workspaces, GitHub Actions.

Planned: Next.js and Recharts for the web app, deployed on Vercel.

## Project structure

```
valuation-studio/
├── packages/engine/    calculation engine (no UI dependencies)
├── docs/               architecture, methodology, user guide (drafts)
├── examples/           sample models (none yet)
└── screenshots/        (none yet)
```

`apps/web` will be added when the web interface is built.

## Installation

Requires Node.js 20 or later and [pnpm](https://pnpm.io).

```bash
git clone <repository-url>
cd valuation-studio
pnpm install
```

## Testing

```bash
pnpm typecheck
pnpm test
```

## Configuration

No environment variables are needed yet. See `.env.example`.

## Roadmap

Planned, not implemented:

- WACC by CAPM build-up
- Enterprise value to equity value bridge, with diluted shares by the treasury stock method
- Comparable companies: EV/EBITDA, EV/Sales, P/E and summary statistics
- Sensitivity tables and a football-field chart
- Web interface
- Later: SEC EDGAR import, scenarios, Excel export, PDF memo

## Known limitations

- Only enterprise value is calculated. There is no equity value, per-share value or comparable-company analysis yet.
- The discount rate must be supplied; WACC is not built from the model yet.
- Net operating losses and a full balance sheet are not modelled.
- Not yet tested against published worked examples.
- The planned scope covers non-financial companies only.

## Data sources and attribution

No data is bundled yet. When sample data is added, each input will state its source and retrieval date.

## Security

The project handles no credentials today. Report vulnerabilities as described in [SECURITY.md](SECURITY.md).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Disclaimer

This is a research and analytical tool. It does not provide investment advice, and its outputs depend entirely on the assumptions entered.

## Licence

MIT. See [LICENSE](LICENSE).

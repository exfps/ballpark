# valuation-studio

An open-source studio for corporate valuation: a discounted cash flow (DCF) model and a comparable-company analysis, built around a calculation engine that is tested separately from any interface.

> **Status: early development.** Only the data model and input validation exist so far. There is no DCF calculation, no comparable-company analysis and no web interface yet. This README describes what is implemented today and lists what is planned under [Roadmap](#roadmap).

## Problem

Valuations built in spreadsheets tend to mix inputs, logic and outputs in the same cells, and rarely record where a number came from. That makes them hard to audit and hard to reproduce. valuation-studio keeps assumptions, calculations and outputs separate, and requires every input to carry a source and a date.

Intended users: finance students and junior analysts.

## What exists today

- A versioned model schema (`packages/engine/src/schema`) written with [Zod](https://zod.dev).
- A provenance type: every input is `{ value, source, asOf }`, and validation rejects an input with an empty source or an invalid date.
- Unit tests for the schema (Vitest).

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

- Projections, unlevered free cash flow, discounting with mid-year and stub-period handling
- WACC by CAPM build-up
- Terminal value by Gordon growth and exit multiple, with cross-checks
- Enterprise value to equity value bridge, with diluted shares by the treasury stock method
- Comparable companies: EV/EBITDA, EV/Sales, P/E and summary statistics
- Sensitivity tables and a football-field chart
- Web interface
- Later: SEC EDGAR import, scenarios, Excel export, PDF memo

## Known limitations

- Nothing is calculated yet.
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

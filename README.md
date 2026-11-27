# valuation-studio

An open-source studio for corporate valuation: a discounted cash flow (DCF) model and a comparable-company analysis, built around a calculation engine that is tested separately from any interface.

> **Status: early development.** The data model, the DCF core, WACC, the equity bridge, comparable-company multiples and sensitivity grids exist. The web interface does not exist yet. This README describes what is implemented today and lists what is planned under [Roadmap](#roadmap).

## Problem

Valuations built in spreadsheets tend to mix inputs, logic and outputs in the same cells, and rarely record where a number came from. That makes them hard to audit and hard to reproduce. valuation-studio keeps assumptions, calculations and outputs separate, and requires every input to carry a source and a date.

Intended users: finance students and junior analysts.

## What exists today

- A versioned model schema (`packages/engine/src/schema`) written with [Zod](https://zod.dev).
- A provenance type: every input is `{ value, source, asOf }`, and validation rejects an input with an empty source or an invalid date.
- `computeDcf`: projections, unlevered free cash flow, discounting with a mid-year toggle and stub-period handling, and terminal value by Gordon growth and by exit multiple. It reports terminal value share of enterprise value and the implied exit multiple and growth rate.
- A line-item trace: every calculated number is recorded with its formula and the lines it depends on.
- Errors as values: an impossible model (for example terminal growth at or above the discount rate) returns a typed error, never NaN.
- `computeWacc`: CAPM build-up with beta relevering (Hamada), optional size and country premiums, and target capital-structure weights.
- `bridgeToEquity`: enterprise value to equity value, and value per diluted share by the treasury stock method (solved exactly, not by iteration).
- `computeComps` and `impliedFromComps`: EV/EBITDA, EV/Sales and P/E per peer, summary statistics (mean, median, quartiles) and implied values for a target. Non-positive denominators are excluded with a recorded reason.
- `sensitivityGrid`: enterprise value over discount rate x terminal growth, or discount rate x exit multiple. Each cell is a full DCF run.
- 121 tests (Vitest). Most expected values come from an independent script applying the formulas in [docs/methodology.md](docs/methodology.md). Separately, the engine reproduces printed results from three published worked examples: two full valuations and one partial check (see section 8 of the methodology).

The discount rate is a parameter of `computeDcf`; pass it the result of `computeWacc` or any rate you choose.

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

- A football-field chart
- Web interface
- Later: SEC EDGAR import, scenarios, Excel export, PDF memo

## Known limitations

- Peer market caps use basic shares unless option and RSU data are entered for that peer, and there is no adjustment for size, growth or margin differences. Peer data is entered by the user; none is bundled.
- There is no user interface yet, so the comps and sensitivity results are available only through the engine's functions.
- Option and RSU terms are aggregate tranches; vesting, performance conditions and convertibles are not modelled.
- Betas, rates and premiums are entered by the user; no market data is bundled.
- Net operating losses and a full balance sheet are not modelled.
- Published-example checks cover discounting, terminal value and the equity bridge. None tests the projection module, because the sources print free cash flow directly.
- One published example (LIUC) uses a non-standard terminal value convention and is checked only in part.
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

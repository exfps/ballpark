# Ballpark

An open-source tool for company valuation: a discounted cash flow (DCF) model and a comparable-company analysis, built around a calculation engine that is tested separately from any interface.

The name is deliberate. A valuation is a range, not a point, and the football-field chart is the main output.

> **Status: working, pre-release.** The engine, web interface, command line and Excel export are implemented and tested. The interface opens on a valuation of Colgate-Palmolive (NYSE: CL) built from filings and provider data dated 2026-12-03. SEC EDGAR import, scenarios and a PDF memo do not exist yet; see [Roadmap](#roadmap).

## Problem

Valuations built in spreadsheets tend to mix inputs, logic and outputs in the same cells, and rarely record where a number came from. That makes them hard to audit and hard to reproduce. Ballpark keeps assumptions, calculations and outputs separate, and requires every input to carry a source and a date.

Intended users: finance students and junior analysts.

## Screenshots

The figures are a snapshot of Colgate-Palmolive on 2026-12-03. Sources and dates for every input are in `examples/colgate-palmolive.json`.

![Overview, dark theme](screenshots/overview-dark.png)

![Overview, light theme](screenshots/overview-light.png)

CLI report: [screenshots/cli-value.png](screenshots/cli-value.png). Full page: [screenshots/full-page-dark.png](screenshots/full-page-dark.png). Narrow screens: [screenshots/mobile-dark.png](screenshots/mobile-dark.png).

## What exists today

- `apps/web`: a Next.js interface over the engine. It shows enterprise value, equity value, value per share, terminal value share and the implied exit multiple or growth rate in a bar that stays visible; projected cash flows; both terminal methods side by side; the bridge to a share price; a sensitivity grid; a peer table where peers can be included or excluded; a football field; and the full audit trail. Every input shows its source and date, and an edited input is stamped as entered in the interface, with its previous source kept in the note. A model can be loaded from and saved to a JSON file (format in [docs/model-format.md](docs/model-format.md)) and the valuation can be exported to an Excel workbook with live formulas. It runs entirely in the browser, with no server calls and no stored data.

- A versioned model schema (`packages/engine/src/schema`) written with [Zod](https://zod.dev).
- A provenance type: every input is `{ value, source, asOf }`, and validation rejects an input with an empty source or an invalid date.
- `computeDcf`: projections, unlevered free cash flow, discounting with a mid-year toggle and stub-period handling, and terminal value by Gordon growth and by exit multiple. It reports terminal value share of enterprise value and the implied exit multiple and growth rate.
- A line-item trace: every calculated number is recorded with its formula and the lines it depends on.
- Errors as values: an impossible model (for example terminal growth at or above the discount rate) returns a typed error, never NaN.
- `computeWacc`: CAPM build-up with beta relevering (Hamada), optional size and country premiums, and target capital-structure weights.
- `bridgeToEquity`: enterprise value to equity value, and value per diluted share by the treasury stock method (solved exactly, not by iteration).
- `computeComps` and `impliedFromComps`: EV/EBITDA, EV/Sales and P/E per peer, summary statistics (mean, median, quartiles) and implied values for a target. Non-positive denominators are excluded with a recorded reason.
- `sensitivityGrid`: enterprise value over discount rate x terminal growth, or discount rate x exit multiple. Each cell is a full DCF run.
- Excel export (`packages/excel`): inputs with their sources, WACC, DCF, equity bridge, both sensitivity grids, peer table and football-field values as formulas, plus a reconciliation sheet against the on-screen figures. Tests have LibreOffice recalculate every formula and compare it with the engine (section 11 of the methodology).
- A command-line tool (`packages/cli`): `ballpark validate`, `value` and `export` run a model file without a browser. It builds to one file that needs only Node.
- 174 tests (Vitest): 131 for the engine, 12 for the Excel export, 11 for the command line and 20 for the interface and example file. Most expected values come from an independent script applying the formulas in [docs/methodology.md](docs/methodology.md). Separately, the engine reproduces printed results from three published worked examples: two full valuations and one partial check (see section 8 of the methodology).

The discount rate is a parameter of `computeDcf`; pass it the result of `computeWacc` or any rate you choose.

## Technology stack

TypeScript (strict), Zod, Vitest, pnpm workspaces, GitHub Actions. Interface: Next.js 15 and React 19, with hand-drawn SVG for the football field (no charting library) and self-hosted IBM Plex Sans and IBM Plex Mono fonts.

Excel export uses [ExcelJS](https://github.com/exceljs/exceljs), loaded only when you click export.

## Project structure

```
ballpark/
├── packages/engine/    calculation engine, valuation pipeline, model file reader and writer
├── packages/excel/     Excel workbook builder (formulas, verified against the engine)
├── packages/cli/       command-line tool, bundled to a single file
├── apps/web/           Next.js interface over the engine
├── docs/               architecture, methodology, user guide
├── examples/           colgate-palmolive.json, the complete model the interface opens on
└── screenshots/        screenshots of the interface
```

## Installation

Requires Node.js 20 or later (`.nvmrc` pins 22) and [pnpm](https://pnpm.io).

```bash
git clone <repository-url>
cd ballpark
pnpm install
```

## Valuing your own company

Copy `examples/colgate-palmolive.json`, replace the values and the sources, and load it with **Load model** in the interface. Every number needs a source and a date; a file that omits them is rejected with the field path. [docs/model-format.md](docs/model-format.md) describes each field.

## Running the interface

```bash
pnpm --filter @ballpark/web dev
```

Then open http://localhost:3000. For a production build, run `pnpm --filter @ballpark/web build` and then `pnpm --filter @ballpark/web start`.

## Command line

The same engine runs without a browser. Build the single-file tool once:

```bash
pnpm build:cli
node packages/cli/dist/ballpark.mjs --help
```

```bash
ballpark validate model.json                  # list every problem with its field path
ballpark value model.json                     # key figures, cash flows, sensitivity, value ranges
ballpark value model.json --method exit --rate 0.09
ballpark value model.json --json              # the main figures as JSON, for scripts
ballpark export model.json -o meridian.xlsx   # Excel workbook with live formulas
```

`dist/ballpark.mjs` contains everything it needs, so you can copy it anywhere with Node 20 or later and run it with `node ballpark.mjs`. The exit code is 0 on success and 1 for a bad file, bad option or a model that cannot be valued, so it works in scripts. The numbers come from the same engine as the interface.

## Hosting it as a static site

The interface has no server code, so it can be exported as plain files and served from any static host, including under a sub-path:

```
BALLPARK_BASE_PATH=/software/ballpark pnpm --filter @ballpark/web build:static
```

The site is written to `apps/web/out/`. Copy its contents into the folder your host serves at that path (here, `software/ballpark/`). Leave `BALLPARK_BASE_PATH` unset to serve from the root of a host. The page loads its fonts and scripts from the same folder and makes no network requests.

## Testing

```bash
pnpm typecheck
pnpm test
```

## Configuration

No environment variables are needed yet. See `.env.example`.

## Roadmap

Planned, not implemented:

- A hosted demo
- Scenarios (base, bull, bear)
- Later: SEC EDGAR import, PDF memo

## Known limitations

- Peer market caps use basic shares unless option and RSU data are entered for that peer, and there is no adjustment for size, growth or margin differences. Peer data is entered by the user; none is bundled.
- Edits are kept in memory and lost on reload unless you save the model file. There is no account or cloud storage.
- The Excel export fixes the number of option tranches at export time. Its formulas are checked against LibreOffice, not Microsoft Excel itself. The football field is a table, not a chart.
- The football-field ranges are sensitivity and percentile ranges, not confidence intervals.
- Option and RSU terms are aggregate tranches; vesting, performance conditions and convertibles are not modelled.
- The bundled Colgate-Palmolive model is a dated snapshot. Peer prices, consensus-derived growth and margins and balance sheet items from a data provider go stale and must be refreshed before the figures are relied on.
- Peer multiples mix fiscal periods (Procter & Gamble and Clorox to June 2026, Church & Dwight and Kimberly-Clark to December 2025) and use reported rather than adjusted earnings, so they are rough.
- Net operating losses and a full balance sheet are not modelled.
- Published-example checks cover discounting, terminal value and the equity bridge. None tests the projection module, because the sources print free cash flow directly.
- One published example (LIUC) uses a non-standard terminal value convention and is checked only in part.
- The planned scope covers non-financial companies only.

## Data sources and attribution

The bundled model is Colgate-Palmolive on 2026-12-03. Each input names its source and date in the file. Colgate's non-GAAP operating profit, option and unit counts, share count and cash come from its FY2025 Form 10-K and Q3 2026 Form 10-Q on SEC EDGAR. Other statement figures, prices, market capitalizations and analyst consensus come from the Bigdata.com company tearsheet (FinancialModelingPrep data) and are rounded to $10 million. The risk-free rate is the 10-year Treasury constant maturity from FRED, the equity risk premium and Household Products beta come from Aswath Damodaran's January 2026 datasets, and the credit spread from his synthetic rating table. Projection assumptions marked "Ballpark author assumption" are the author's. Provider prices and consensus figures may carry redistribution terms; check them before republishing a modified file. The engine's published-example tests use printed figures from three teaching sources, credited in section 8 of [docs/methodology.md](docs/methodology.md).

## Security

The project handles no credentials today. Report vulnerabilities as described in [SECURITY.md](SECURITY.md).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Disclaimer

This is a research and analytical tool. It does not provide investment advice, and its outputs depend entirely on the assumptions entered.

## Licence

MIT. See [LICENSE](LICENSE).

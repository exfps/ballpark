# Ballpark

An open-source tool for company valuation: a discounted cash flow (DCF) model and a comparable-company analysis, built around a calculation engine that is tested separately from any interface.

The name is deliberate. A valuation is a range, not a point, and the football-field chart is the main output.

> **Status: early development.** The data model, the DCF core, WACC, the equity bridge, comparable-company multiples and sensitivity grids exist. A web interface exists and runs on an illustrative, fictional sample model. Loading your own model, SEC EDGAR import and Excel export do not exist yet. This README describes what is implemented today and lists what is planned under [Roadmap](#roadmap).

## Problem

Valuations built in spreadsheets tend to mix inputs, logic and outputs in the same cells, and rarely record where a number came from. That makes them hard to audit and hard to reproduce. Ballpark keeps assumptions, calculations and outputs separate, and requires every input to carry a source and a date.

Intended users: finance students and junior analysts.

## Screenshots

The figures shown are invented sample data for a fictional company. They are not market data.

![Overview, light theme](screenshots/overview-light.png)

![Overview, dark theme](screenshots/overview-dark.png)

CLI report: [screenshots/cli-value.png](screenshots/cli-value.png). Full page: [screenshots/full-page-light.png](screenshots/full-page-light.png). Narrow screens: [screenshots/mobile-light.png](screenshots/mobile-light.png).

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

TypeScript (strict), Zod, Vitest, pnpm workspaces, GitHub Actions. Interface: Next.js 15 and React 19, with hand-drawn SVG for the football field (no charting library) and self-hosted Newsreader and IBM Plex Sans fonts.

Excel export uses [ExcelJS](https://github.com/exceljs/exceljs), loaded only when you click export.

## Project structure

```
ballpark/
├── packages/engine/    calculation engine, valuation pipeline, model file reader and writer
├── packages/excel/     Excel workbook builder (formulas, verified against the engine)
├── packages/cli/       command-line tool, bundled to a single file
├── apps/web/           Next.js interface over the engine
├── docs/               architecture, methodology, user guide
├── examples/           sample-model.json, a complete fictional model to copy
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

Copy `examples/sample-model.json`, replace the values and the sources, and load it with **Load model** in the interface. Every number needs a source and a date; a file that omits them is rejected with the field path. [docs/model-format.md](docs/model-format.md) describes each field.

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
- Betas, rates and premiums are entered by the user; no market data is bundled.
- Net operating losses and a full balance sheet are not modelled.
- Published-example checks cover discounting, terminal value and the equity bridge. None tests the projection module, because the sources print free cash flow directly.
- One published example (LIUC) uses a non-standard terminal value convention and is checked only in part.
- The planned scope covers non-financial companies only.

## Data sources and attribution

The only bundled data is the fictional sample company (Meridian Industrial Group and its peers). Its figures are invented and are marked as such in each source field. The engine's published-example tests use printed figures from three teaching sources, credited in section 8 of [docs/methodology.md](docs/methodology.md). No market data is bundled; rates, betas and peer figures are entered by the user with a source and date.

## Security

The project handles no credentials today. Report vulnerabilities as described in [SECURITY.md](SECURITY.md).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Disclaimer

This is a research and analytical tool. It does not provide investment advice, and its outputs depend entirely on the assumptions entered.

## Licence

MIT. See [LICENSE](LICENSE).

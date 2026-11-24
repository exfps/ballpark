# Contributing

Thanks for your interest. The project is in early development, so the most useful contributions right now are bug reports, review of the methodology, and test cases from published valuation examples.

## Setup

```bash
pnpm install
pnpm typecheck
pnpm test
```

Node.js 20 or later and pnpm are required.

## Guidelines

- Keep the engine package free of UI dependencies and I/O.
- Every financial calculation needs a test. Where possible, test against a published worked example and cite the source in the test file.
- Do not add data you do not have the right to redistribute. State the source and retrieval date for any figures.
- Keep pull requests focused, with a clear description of what changed and why.
- Do not commit secrets. Use `.env.example` for configuration examples.

## Reporting issues

Open an issue with the input that produced the problem, the output you expected and the output you got.

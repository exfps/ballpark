# Methodology

Status: covers the DCF core (milestone 1). WACC, the enterprise-to-equity bridge, comparable companies and sensitivity tables are not implemented yet and are not described here.

Rates, margins and weights are decimals (0.10 means 10%). Money is in the model's currency and unit.

## 1. Projections

For each projected fiscal year t:

```
revenue_t = revenue_(t-1) x (1 + growth_t)
EBIT_t    = revenue_t x EBIT margin_t
D&A_t     = revenue_t x D&A %
EBITDA_t  = EBIT_t + D&A_t
taxes_t   = max(EBIT_t, 0) x tax rate
NOPAT_t   = EBIT_t - taxes_t
capex_t   = revenue_t x capex %
dNWC_t    = NWC % x (revenue_t - revenue_(t-1))
UFCF_t    = NOPAT_t + D&A_t - capex_t - dNWC_t
```

The base revenue is the historical revenue of the fiscal year before the first projected year. If it is missing the engine returns `MISSING_BASE_YEAR` rather than guessing.

Simplifications, stated so they are not mistaken for features:
- No tax credit on a loss, and net operating loss carry-forwards are not modelled.
- Working capital is a single percentage of incremental revenue, not a balance-sheet build.
- There is no balance sheet and no debt schedule.

## 2. Timing

The first projected year is the one ending on the first fiscal year end strictly after the valuation date. Its length is the stub fraction:

```
stub = days from valuation date to that year end / days in that fiscal year
```

A valuation dated exactly on a fiscal year end therefore values a full first year (stub = 1). A 29 February fiscal year end falls on 28 February in non-leap years.

Year 1 contributes `UFCF_1 x stub`. Later years contribute their full UFCF.

Time of each cash flow, measured in years from the valuation date, for year i = 1..N:

| | Year 1 | Year i >= 2 |
|---|---|---|
| End of period | stub | stub + (i - 1) |
| Mid-year | stub / 2 | stub + (i - 1) - 0.5 |

Discount factor: `1 / (1 + r)^time`. The terminal date is the end of year N: `T = stub + (N - 1)`.

## 3. Terminal value

Both methods are computed for every valuation so each can be checked against the other.

**Gordon growth.** With the final-year full-period UFCF:

```
TV_gordon = UFCF_N x (1 + g) / (r - g)            end-of-period
TV_gordon = UFCF_N x (1 + g) / (r - g) x (1+r)^0.5   mid-year
```

The mid-year factor is there because the perpetuity's cash flows also arrive half a year earlier than year-end timing assumes. Valuing the plain Gordon formula and discounting it at `T - 0.5` is the same thing. The uplift form is used so that `TV_gordon` is stated at the terminal date and can be compared directly with an exit-multiple value.

**Exit multiple.**

```
TV_exit = EBITDA_N x multiple
```

It is a value at the terminal date and is discounted at `T` under both conventions.

**Present value and enterprise value.**

```
PV(TV) = TV x 1 / (1 + r)^T
EV     = sum of PV(cash flows) + PV(TV)
terminal value share = PV(TV) / EV
```

**Cross-checks shown for each method.**
- Implied exit multiple: `TV / EBITDA_N`.
- Implied perpetual growth, from solving the Gordon formula for g, with u = 1 (end-of-period) or (1+r)^0.5 (mid-year):

```
g = (TV x r - UFCF_N x u) / (TV + UFCF_N x u)
```

## 4. When the engine refuses

Errors come back as values with a stable code. No result contains NaN or Infinity.

| Code | Condition |
|---|---|
| `INVALID_DISCOUNT_RATE` | Rate is not finite or is at or below -100% |
| `GROWTH_NOT_BELOW_DISCOUNT_RATE` | Terminal growth is at or above the discount rate |
| `NON_POSITIVE_TERMINAL_CASH_FLOW` | Final-year UFCF is not positive, so a perpetuity is not meaningful |
| `NON_POSITIVE_TERMINAL_EBITDA` | Final-year EBITDA is not positive, so an exit multiple is not meaningful |
| `MISSING_BASE_YEAR` | No historical revenue for the year before the first projected year |
| `INVALID_DATE` | Malformed valuation date or fiscal year end |

A terminal method that cannot be computed returns its error inside the result; the other method is still reported.

## 5. Worked example (the hand case in the tests)

Fictional company. Base revenue 1,000 (fiscal 2026); growth 10% for three years; EBIT margin 20%; tax 25%; D&A 5% and capex 6% of revenue; NWC 10% of the change in revenue; discount rate 10%; terminal growth 3%; exit multiple 8x. Valuation date 2026-12-31, fiscal year end 12-31.

Year 1: revenue 1,100; EBIT 220; taxes 55; NOPAT 165; D&A 55; capex 66; change in NWC 0.10 x (1,100 - 1,000) = 10; UFCF = 165 + 55 - 66 - 10 = 144.
Years 2 and 3 give UFCF of 158.4 and 174.24, and year-3 EBITDA of 332.75.

| Case | PV of cash flows | EV, Gordon | EV, exit multiple |
|---|---|---|---|
| End-of-period | 392.73 | 2,318.96 | 2,392.73 |
| Mid-year | 411.90 | 2,432.15 | 2,411.90 |
| Valuation 2027-07-01, end-of-period | 343.39 | 2,363.38 | 2,440.73 |
| Valuation 2027-07-01, mid-year | 358.46 | 2,477.04 | 2,455.80 |

For the end-of-period case: Gordon TV 2,563.82 gives a terminal value share of 83.1% and an implied exit multiple of 7.70x; the exit-multiple TV of 2,662 implies perpetual growth of 3.24%.

The expected values in `packages/engine/tests/dcf.test.ts` were produced by a separate script that applies these formulas independently of the engine. They are checks of the engine against the formulas above, not against a published valuation. Reproducing published worked examples is a separate, later milestone.

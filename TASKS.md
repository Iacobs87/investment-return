# Tasks

- [x] Privacy setup: handoff moved to gitignored `private-data/`
- [x] Data schema, validation (Romanian messages), built-in dataset with the real six cases (owner approved publishing)
- [x] Calculation engine: real estate (monthly IRR), ETF, hypothetical stocks, inflation (uniform), XIRR, aggregates, matched capital
- [x] Tests: public synthetic tests + private golden tests (all golden values within tolerance)
- [x] UI: dashboard, comparisons, case detail, scenario lab, methodology, data import/export; light/dark; mobile
- [x] Playwright smoke tests (desktop + 390 px)
- [x] GitHub Pages workflow and README
- [ ] Create GitHub repo and push (awaiting approval)
- [ ] Verify ETF prices and HICP factors from primary sources, then mark `verified`

## Later
- User-entered dated cash flows; bonds, deposits, financed properties
- Validated monthly ETF/HICP series (enables matched capital for ETF and aggregate real returns)
- Romanian purchasing power (CPI + FX), taxes
- Drawdown/volatility only once frequency data exists

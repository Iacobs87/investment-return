// Public tests: synthetic fixtures only. Personal golden values live in the gitignored private-data/ folder.
import { describe, expect, it } from 'vitest';
import demo from '../src/data/cases.json';
import { computeCase, hypotheticalValue, realAnnualized } from '../src/engine/compute';
import { aggregateStrategy, isValidStrategy, matchedAlternative } from '../src/engine/aggregate';
import { annualizeMonthly, monthlyIrr, xirr } from '../src/engine/irr';
import { parseDatasetJson, validateCase, validateDataset } from '../src/engine/validate';
import type { EtfCase, RealEstateCase, StocksCase } from '../src/engine/types';

const close = (a: number, b: number, tol = 1e-9) => expect(Math.abs(a - b)).toBeLessThanOrEqual(tol);

const re: RealEstateCase = {
  id: 1,
  type: 'real_estate',
  label: 'Test RE',
  startDate: '2020-01-01',
  months: 60,
  initialCapital: 100000,
  purchasePrice: 90000,
  initialFitOut: 10000,
  monthlyRent: 500,
  occupancy: 1,
  additionalCosts: 6000,
  costTiming: 'uniform_month_end_estimate',
  saleEstimate: 110000,
  inflationFactor: 1.2,
  taxes: 0,
  fees: 0,
};
const etf: EtfCase = {
  id: 3,
  type: 'etf_historical_alternative',
  label: 'Test ETF',
  startDate: '2020-01-01',
  months: 60,
  initialCapital: 100000,
  inflationFactor: 1.2,
  ticker: 'TEST',
  accumulating: true,
  currencyHedged: false,
  entryPrice: 50,
  exitPrice: 80,
  entryPriceDate: null,
  exitPriceDate: null,
  priceStatus: 'synthetic',
  taxes: 0,
  fees: 0,
};
const stocks: StocksCase = {
  id: 5,
  type: 'stocks_hypothetical',
  label: 'Test stocks',
  startDate: '2020-01-01',
  months: 60,
  initialCapital: 100000,
  inflationFactor: 1.2,
  annualCagr: 0.1,
  taxes: 0,
  fees: 0,
};

/** Independent reference: monthly NPV by direct discounting. */
const npv = (flows: number[], r: number) => flows.reduce((s, f, m) => s + f / Math.pow(1 + r, m), 0);

describe('real estate', () => {
  const r = computeCase(re);
  it('accumulated value, profit and ROI follow the contract', () => {
    close(r.distributions, 500 * 60);
    close(r.grossAccumulated, 110000 + 30000);
    close(r.contributedCapital, 100000 + 6000);
    close(r.profit, 110000 + 30000 - 100000 - 6000);
    close(r.roi, r.profit / 106000);
  });
  it('does not double count costs paid from rent', () => {
    close(r.netTerminalCash!, 110000 + 30000 - 6000);
    // Profit equals net terminal cash minus initial capital: costs are counted once.
    close(r.profit, r.netTerminalCash! - 100000);
    close(r.flows.reduce((a, b) => a + b, 0), r.profit);
  });
  it('IRR is a root of the NPV (independent check) and differs from ROI/years', () => {
    const monthly = Math.pow(1 + r.annualizedReturn!, 1 / 12) - 1;
    close(npv(r.flows, monthly), 0, 1e-6);
    expect(Math.abs(r.annualizedReturn! - r.roi / 5)).toBeGreaterThan(1e-4);
  });
  it('zero rent and zero costs: IRR equals CAGR of sale over purchase', () => {
    const x = computeCase({ ...re, monthlyRent: 0, additionalCosts: 0 });
    close(x.annualizedReturn!, Math.pow(110000 / 100000, 12 / 60) - 1, 1e-10);
    close(x.distributions, 0);
  });
  it('vacancy scales collected rent', () => {
    const x = computeCase({ ...re, occupancy: 0.5 });
    close(x.distributions, 250 * 60);
  });
  it('rental yields label their denominators', () => {
    close(r.breakdown.grossYieldOnPurchase!, 6000 / 90000);
    close(r.breakdown.grossYieldOnTotalCost!, 6000 / 106000);
    close(r.breakdown.grossYieldOnSale!, 6000 / 110000);
    close(r.breakdown.netYieldOnTotalCost!, (6000 - 1200) / 106000);
  });
  it('rent reinvested at 0% gives the same profit as no reinvestment', () => {
    const x = computeCase({ ...re, reinvestRent: true, reinvestmentRate: 0 });
    close(x.profit, r.profit, 1e-6);
    expect(x.warnings).toContain('reinvestment_assumed');
  });
  it('rent reinvested at a positive rate adds reinvestment gain', () => {
    const x = computeCase({ ...re, reinvestRent: true, reinvestmentRate: 0.03 });
    expect(x.breakdown.reinvestmentGain).toBeGreaterThan(0);
    expect(x.profit).toBeGreaterThan(r.profit);
  });
  it('extra dated costs are added to contributions once', () => {
    const x = computeCase({ ...re, extraCosts: [{ month: 12, amount: 2000 }] });
    close(x.contributedCapital, r.contributedCapital + 2000);
    close(x.profit, r.profit - 2000);
    close(x.flows[12]!, r.flows[12]! - 2000);
  });
  it('flags sale value as estimate', () => expect(r.warnings).toContain('sale_is_estimate'));
});

describe('ETF', () => {
  const r = computeCase(etf);
  it('final value = P·exit/entry, no dividends added', () => {
    close(r.grossAccumulated, (100000 * 80) / 50);
    close(r.distributions, 0);
    close(r.breakdown.etfUnits!, 2000);
  });
  it('CAGR from start/end', () => close(r.annualizedReturn!, Math.pow(1.6, 12 / 60) - 1, 1e-12));
  it('flags unverified prices and missing entry date', () => {
    expect(r.warnings).toContain('unverified_prices');
    expect(r.warnings).toContain('missing_entry_price_date');
  });
});

describe('hypothetical stocks', () => {
  it('ending value = P(1+CAGR)^(N/12) and CAGR round-trips', () => {
    const r = computeCase(stocks);
    close(r.grossAccumulated, 100000 * Math.pow(1.1, 5), 1e-6);
    close(r.annualizedReturn!, 0.1, 1e-12);
    expect(r.warnings).toContain('hypothetical_return');
  });
  it('zero return', () => {
    const r = computeCase({ ...stocks, annualCagr: 0 });
    close(r.profit, 0, 1e-9);
    close(r.roi, 0, 1e-12);
  });
  it('negative return above −100% is valid', () => {
    const r = computeCase({ ...stocks, annualCagr: -0.3 });
    close(r.grossAccumulated, 100000 * Math.pow(0.7, 5), 1e-6);
    close(r.annualizedReturn!, -0.3, 1e-12);
    expect(validateCase({ ...stocks, annualCagr: -0.3 }).errors).toEqual([]);
  });
  it('−100% or below is rejected', () => {
    expect(validateCase({ ...stocks, annualCagr: -1 }).errors.length).toBeGreaterThan(0);
  });
  it('extra contributions switch the label to IRR', () => {
    const r = computeCase({ ...stocks, extraContributions: [{ month: 30, amount: 1000 }] });
    expect(r.annualizedLabel).toBe('IRR');
    close(r.annualizedReturn!, 0.1, 1e-8);
  });
});

describe('inflation', () => {
  it('zero inflation: real = nominal', () => {
    const r = computeCase({ ...re, inflationFactor: 1 });
    close(r.realAnnualizedReturn!, r.annualizedReturn!, 1e-12);
    close(r.realCashFlowProfit, r.profit, 1e-6);
    close(r.inflationErosion, 0);
  });
  it('deflation (F < 1) raises real above nominal', () => {
    const r = computeCase({ ...re, inflationFactor: 0.95 });
    expect(r.realAnnualizedReturn!).toBeGreaterThan(r.annualizedReturn!);
  });
  it('real annualized via formula equals IRR on deflated flows (uniform model)', () => {
    const r = computeCase(re);
    const deflated = r.flows.map((f, m) => f / Math.pow(1.2, m / 60));
    const realIrr = annualizeMonthly(monthlyIrr(deflated).rate!);
    close(r.realAnnualizedReturn!, realIrr, 1e-9);
    close(realAnnualized(r.annualizedReturn, 1.2, 60)!, realIrr, 1e-9);
  });
  it('real cash-flow profit and cash-held purchasing power are different quantities', () => {
    const r = computeCase(re);
    close(r.cashHeldPurchasingPower, r.grossAccumulated / 1.2);
    close(r.netCashHeldPurchasingPower!, r.netTerminalCash! / 1.2);
    expect(Math.abs(r.realCashFlowProfit - (r.cashHeldPurchasingPower - r.contributedCapital))).toBeGreaterThan(1);
  });
  it('ETF real final value = final / F', () => {
    const r = computeCase(etf);
    close(r.cashHeldPurchasingPower, 160000 / 1.2);
    close(r.realCashFlowProfit, 160000 / 1.2 - 100000, 1e-6);
  });
});

describe('IRR solver', () => {
  it('returns unavailable when there is no root', () => {
    expect(monthlyIrr([100, 100, 100]).rate).toBeNull();
    expect(monthlyIrr([-100, -100]).rate).toBeNull();
  });
  it('warns on multiple sign changes', () => {
    const r = computeCase({ ...re, monthlyRent: 0, additionalCosts: 0, extraCosts: [], saleEstimate: 110000, reinvestRent: false, months: 2, startDate: '2020-01-01' });
    expect(r.warnings).not.toContain('irr_multiple_sign_changes');
    expect(monthlyIrr([-100, 230, -132]).roots.length).toBe(2);
  });
  it('XIRR: doubling in exactly 365 days = 100%', () => {
    const r = xirr([
      { date: new Date(Date.UTC(2021, 0, 1)), amount: -100 },
      { date: new Date(Date.UTC(2022, 0, 1)), amount: 200 },
    ]);
    close(r.rate!, 1, 1e-9);
  });
  it('hypotheticalValue helper', () => close(hypotheticalValue(1000, 0.2, 24), 1440, 1e-9));
});

describe('validation', () => {
  it('built-in dataset is valid', () => {
    const v = validateDataset(demo);
    expect(v.ok).toBe(true);
    expect((demo as { dataKind: string }).dataKind).toBe('builtin');
  });
  it('rejects NaN, zero duration, bad dates and non-positive prices', () => {
    expect(validateCase({ ...re, monthlyRent: NaN }).errors.length).toBe(1);
    expect(validateCase({ ...re, months: 0 }).errors.length).toBeGreaterThan(0);
    expect(validateCase({ ...re, startDate: '2020-02-30' }).errors.length).toBe(1);
    expect(validateCase({ ...etf, entryPrice: 0 }).errors.length).toBe(1);
    expect(validateCase({ ...re, occupancy: 1.5 }).errors.length).toBe(1);
    expect(() => computeCase({ ...re, months: 0 })).toThrow();
  });
  it('invalid JSON fails safely', () => {
    const v = parseDatasetJson('{ not json');
    expect(v.ok).toBe(false);
    expect(parseDatasetJson('[]').ok).toBe(false);
    expect(parseDatasetJson(JSON.stringify({ ...demo, cases: [{ id: 1, type: 'gold' }] })).ok).toBe(false);
  });
  it('export → re-import round trips', () => {
    const v = parseDatasetJson(JSON.stringify(demo));
    expect(v.ok).toBe(true);
    if (v.ok) expect(v.dataset.cases).toEqual(demo.cases);
  });
  it('rejects groups referencing unknown cases', () => {
    expect(validateDataset({ ...demo, strategyGroups: [[1, 99]] }).ok).toBe(false);
  });
});

describe('strategies and fair comparison', () => {
  const results = [computeCase(re), computeCase({ ...re, id: 2, startDate: '2022-01-01', months: 24 })];
  const cases = [re, { ...re, id: 2, startDate: '2022-01-01', months: 24 }];
  it('aggregate ROI is Σprofit/Σcontributed (not annualized)', () => {
    const a = aggregateStrategy(cases, results);
    close(a.profit, results[0]!.profit + results[1]!.profit);
    close(a.roi, a.profit / a.contributedCapital);
    expect(a.xirr).not.toBeNull();
    expect(a.realAvailable).toBe(false);
  });
  it('alternative strategies cannot be summed into one portfolio', () => {
    expect(isValidStrategy([re, etf])).toBe(false);
    expect(isValidStrategy([etf, { ...etf, id: 4 }])).toBe(true);
  });
  it('matched capital: unavailable for ETF without a price series', () => {
    expect(matchedAlternative(re, etf).available).toBe(false);
  });
  it('matched capital: hypothetical stocks receive the same dated contributions', () => {
    const m = matchedAlternative(re, stocks);
    expect(m.available).toBe(true);
    if (m.available) close(m.result.contributedCapital, computeCase(re).contributedCapital, 1e-6);
  });
});

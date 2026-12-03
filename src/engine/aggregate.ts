// Strategy aggregates and matched-capital scenarios.
import { computeCase } from './compute';
import { flowDate, parseIsoDate } from './dates';
import { xirr, type DatedFlow } from './irr';
import type { CaseResult, InflationMeta, InvestmentCase, RealEstateCase, StocksCase } from './types';

export interface StrategyAggregate {
  ids: number[];
  contributedCapital: number;
  grossAccumulated: number;
  profit: number;
  /** Aggregate ROI = Σprofit / Σcontributed. Not annualized. */
  roi: number;
  /** XIRR on all dated flows of the strategy (ACT/365, day-1 assumption). */
  xirr: number | null;
  /** Aggregate real returns need a shared price-index base; with per-case factors they are unavailable. */
  realAvailable: false;
}

/**
 * Sum independent investments WITHIN one strategy (e.g. both apartments).
 * Never call this with mutually exclusive alternatives (e.g. case 1 + case 3).
 */
export function aggregateStrategy(cases: InvestmentCase[], results: CaseResult[]): StrategyAggregate {
  let contributed = 0;
  let gross = 0;
  const flows: DatedFlow[] = [];
  let datesOk = true;
  for (const c of cases) {
    const r = results.find((x) => x.id === c.id);
    if (!r) continue;
    contributed += r.contributedCapital;
    gross += r.grossAccumulated;
    const start = parseIsoDate(c.startDate);
    if (!start) {
      datesOk = false;
      continue;
    }
    r.flows.forEach((amount, m) => {
      if (amount !== 0) flows.push({ date: flowDate(start, m), amount });
    });
  }
  const profit = gross - contributed;
  return {
    ids: cases.map((c) => c.id),
    contributedCapital: contributed,
    grossAccumulated: gross,
    profit,
    roi: contributed > 0 ? profit / contributed : NaN,
    xirr: datesOk && flows.length > 1 ? xirr(flows).rate : null,
    realAvailable: false,
  };
}

/**
 * Checks a strategy group is a set of independent holdings: all cases must share one type.
 * Mixing real estate with its alternatives would double count the same money.
 */
export function isValidStrategy(cases: InvestmentCase[]): boolean {
  return cases.length > 0 && cases.every((c) => c.type === cases[0]!.type);
}

export type MatchedResult =
  | { available: true; altCase: StocksCase; result: CaseResult }
  | { available: false; reason: 'no_price_series' | 'not_applicable' };

/**
 * Matched-capital alternative: invest the same dated extra contributions the property needed
 * (fit-out included at t=0, later costs at their modelled month-ends) into the alternative.
 * Only possible with a growth model; an ETF needs a full validated price series, which we do not have.
 */
export function matchedAlternative(re: RealEstateCase, alt: InvestmentCase, inflation?: InflationMeta): MatchedResult {
  if (alt.type === 'etf_historical_alternative') return { available: false, reason: 'no_price_series' };
  if (alt.type !== 'stocks_hypothetical') return { available: false, reason: 'not_applicable' };
  const N = alt.months;
  const extra: { month: number; amount: number }[] = [];
  if (re.months === N && re.additionalCosts !== 0) {
    for (let m = 1; m <= N; m++) extra.push({ month: m, amount: re.additionalCosts / N });
  }
  for (const e of re.extraCosts ?? []) if (e.month >= 1 && e.month <= N) extra.push({ month: e.month, amount: e.amount });
  const altCase: StocksCase = {
    ...alt,
    initialCapital: re.purchasePrice + re.initialFitOut + re.fees - alt.fees,
    extraContributions: extra,
  };
  return { available: true, altCase, result: computeCase(altCase, inflation) };
}

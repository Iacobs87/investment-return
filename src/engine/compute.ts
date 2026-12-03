// Pure calculation engine. No UI, no rounding: format only at display time.
import { flowDate, parseIsoDate } from './dates';
import { annualizeMonthly, monthlyIrr, xirr, type DatedFlow } from './irr';
import type {
  Breakdown,
  CaseResult,
  EtfCase,
  InflationMeta,
  InvestmentCase,
  RealEstateCase,
  StocksCase,
  WarningCode,
} from './types';

/** Uniform inflation path: F_m = F^(m/N). */
export function inflationFactorAt(F: number, m: number, N: number): number {
  return Math.pow(F, m / N);
}

export function annualizedInflation(F: number, N: number): number {
  return Math.pow(F, 12 / N) - 1;
}

export function realAnnualized(nominalAnnual: number | null, F: number, N: number): number | null {
  if (nominalAnnual === null) return null;
  return (1 + nominalAnnual) / Math.pow(F, 12 / N) - 1;
}

/** Hypothetical stock value: P·(1+CAGR)^(N/12). */
export function hypotheticalValue(P: number, cagr: number, months: number): number {
  return P * Math.pow(1 + cagr, months / 12);
}

export function cagrFrom(start: number, end: number, months: number): number | null {
  if (start <= 0 || months <= 0) return null;
  if (end <= 0) return -1;
  return Math.pow(end / start, 12 / months) - 1;
}

function monthlyRateFromAnnual(annual: number): number {
  return Math.pow(1 + annual, 1 / 12) - 1;
}

function sum(xs: readonly number[]): number {
  let s = 0;
  for (const x of xs) s += x;
  return s;
}

function dated(flows: readonly number[], startDate: string): DatedFlow[] | null {
  const start = parseIsoDate(startDate);
  if (!start) return null;
  return flows.map((amount, m) => ({ date: flowDate(start, m), amount })).filter((f) => f.amount !== 0);
}

function emptyBreakdown(): Breakdown {
  return {
    initialInvestment: 0,
    fitOut: 0,
    laterCosts: 0,
    extraCosts: 0,
    fees: 0,
    taxes: 0,
    rentCollected: 0,
    appreciation: 0,
    reinvestmentGain: 0,
    grossYieldOnPurchase: null,
    grossYieldOnTotalCost: null,
    grossYieldOnSale: null,
    netYieldOnTotalCost: null,
    etfUnits: null,
  };
}

interface Core {
  flows: number[];
  /** Contribution outflows per month (positive numbers), used to deflate contributions. */
  contributionsByMonth: number[];
  contributedCapital: number;
  endingAssetValue: number;
  distributions: number;
  grossAccumulated: number;
  netTerminalCash: number | null;
  annualizedReturn: number | null;
  annualizedLabel: 'IRR' | 'CAGR';
  breakdown: Breakdown;
  warnings: WarningCode[];
}

function irrAnnual(flows: number[], warnings: WarningCode[]): number | null {
  const r = monthlyIrr(flows);
  if (r.signChanges > 1) warnings.push('irr_multiple_sign_changes');
  if (r.roots.length > 1) warnings.push('irr_multiple_roots');
  if (r.rate === null) {
    warnings.push('irr_no_root');
    return null;
  }
  return annualizeMonthly(r.rate);
}

function realEstateCore(c: RealEstateCase): Core {
  const N = c.months;
  const warnings: WarningCode[] = ['sale_is_estimate'];
  const P = c.purchasePrice + c.initialFitOut;
  const rent = c.monthlyRent * c.occupancy;
  const costPerMonth = c.additionalCosts / N;
  if (c.additionalCosts !== 0) warnings.push('costs_timing_estimated');

  const extraByMonth = new Array<number>(N + 1).fill(0);
  for (const e of c.extraCosts ?? []) extraByMonth[e.month] = (extraByMonth[e.month] ?? 0) + e.amount;
  const extraTotal = sum(extraByMonth);

  const R = rent * N;
  const S = c.saleEstimate - c.taxes;
  const flows = new Array<number>(N + 1).fill(0);
  const contributionsByMonth = new Array<number>(N + 1).fill(0);
  flows[0] = -(P + c.fees);
  contributionsByMonth[0] = P + c.fees;

  const breakdown = emptyBreakdown();
  breakdown.initialInvestment = c.purchasePrice;
  breakdown.fitOut = c.initialFitOut;
  breakdown.laterCosts = c.additionalCosts;
  breakdown.extraCosts = extraTotal;
  breakdown.fees = c.fees;
  breakdown.taxes = c.taxes;
  breakdown.rentCollected = R;
  breakdown.appreciation = c.saleEstimate - P;
  const annualRent = 12 * rent;
  breakdown.grossYieldOnPurchase = c.purchasePrice > 0 ? annualRent / c.purchasePrice : null;
  const totalCost = P + c.additionalCosts + extraTotal;
  breakdown.grossYieldOnTotalCost = totalCost > 0 ? annualRent / totalCost : null;
  breakdown.grossYieldOnSale = c.saleEstimate > 0 ? annualRent / c.saleEstimate : null;
  const annualRecurringCosts = ((c.additionalCosts + extraTotal) / N) * 12;
  breakdown.netYieldOnTotalCost = totalCost > 0 ? (annualRent - annualRecurringCosts) / totalCost : null;

  if (c.reinvestRent) {
    // Net rent (after costs) is reinvested at an explicitly assumed rate and paid out at exit.
    // Costs are therefore treated as paid out of rent; contributed capital is P + fees only.
    warnings.push('reinvestment_assumed');
    const rm = monthlyRateFromAnnual(c.reinvestmentRate ?? 0);
    let pot = 0;
    let netSum = 0;
    for (let m = 1; m <= N; m++) {
      const net = rent - costPerMonth - (extraByMonth[m] ?? 0);
      netSum += net;
      pot += net * Math.pow(1 + rm, N - m);
    }
    flows[N] = S + pot;
    breakdown.reinvestmentGain = pot - netSum;
    const gross = S + pot;
    return {
      flows,
      contributionsByMonth,
      contributedCapital: P + c.fees,
      endingAssetValue: S,
      distributions: 0,
      grossAccumulated: gross,
      netTerminalCash: gross,
      annualizedReturn: irrAnnual(flows, warnings),
      annualizedLabel: 'IRR',
      breakdown,
      warnings,
    };
  }

  for (let m = 1; m <= N; m++) {
    const cost = costPerMonth + (extraByMonth[m] ?? 0);
    flows[m] = rent - cost;
    contributionsByMonth[m] = cost;
  }
  flows[N] = (flows[N] ?? 0) + S;

  return {
    flows,
    contributionsByMonth,
    contributedCapital: P + c.fees + c.additionalCosts + extraTotal,
    endingAssetValue: S,
    distributions: R,
    grossAccumulated: S + R,
    netTerminalCash: S + R - c.additionalCosts - extraTotal,
    annualizedReturn: irrAnnual(flows, warnings),
    annualizedLabel: 'IRR',
    breakdown,
    warnings,
  };
}

function etfCore(c: EtfCase): Core {
  const N = c.months;
  const warnings: WarningCode[] = [];
  if (c.priceStatus !== 'verified') warnings.push('unverified_prices');
  if (!c.entryPriceDate) warnings.push('missing_entry_price_date');
  const P = c.initialCapital;
  // Accumulating fund: dividends and TER are already in the price. Fractional units assumed.
  const units = P / c.entryPrice;
  const end = units * c.exitPrice - c.taxes;
  const flows = new Array<number>(N + 1).fill(0);
  flows[0] = -(P + c.fees);
  flows[N] = (flows[N] ?? 0) + end;
  const contributionsByMonth = new Array<number>(N + 1).fill(0);
  contributionsByMonth[0] = P + c.fees;
  const breakdown = emptyBreakdown();
  breakdown.initialInvestment = P;
  breakdown.fees = c.fees;
  breakdown.taxes = c.taxes;
  breakdown.appreciation = units * c.exitPrice - P;
  breakdown.etfUnits = units;
  if (end <= 0) warnings.push('total_loss');
  return {
    flows,
    contributionsByMonth,
    contributedCapital: P + c.fees,
    endingAssetValue: end,
    distributions: 0,
    grossAccumulated: end,
    netTerminalCash: null,
    annualizedReturn: cagrFrom(P + c.fees, end, N),
    annualizedLabel: 'CAGR',
    breakdown,
    warnings,
  };
}

function stocksCore(c: StocksCase): Core {
  const N = c.months;
  const warnings: WarningCode[] = ['hypothetical_return'];
  const P = c.initialCapital;
  const g = c.annualCagr;
  const flows = new Array<number>(N + 1).fill(0);
  const contributionsByMonth = new Array<number>(N + 1).fill(0);
  flows[0] = -(P + c.fees);
  contributionsByMonth[0] = P + c.fees;
  let value = hypotheticalValue(P, g, N);
  let extraTotal = 0;
  for (const e of c.extraContributions ?? []) {
    value += e.amount * Math.pow(1 + g, (N - e.month) / 12);
    extraTotal += e.amount;
    flows[e.month] = (flows[e.month] ?? 0) - e.amount;
    contributionsByMonth[e.month] = (contributionsByMonth[e.month] ?? 0) + e.amount;
  }
  const end = value - c.taxes;
  flows[N] = (flows[N] ?? 0) + end;
  const breakdown = emptyBreakdown();
  breakdown.initialInvestment = P;
  breakdown.extraCosts = extraTotal;
  breakdown.fees = c.fees;
  breakdown.taxes = c.taxes;
  breakdown.appreciation = value - P - extraTotal;
  if (end <= 0) warnings.push('total_loss');
  const contributed = P + c.fees + extraTotal;
  const simple = extraTotal === 0;
  return {
    flows,
    contributionsByMonth,
    contributedCapital: contributed,
    endingAssetValue: end,
    distributions: 0,
    grossAccumulated: end,
    netTerminalCash: null,
    annualizedReturn: simple ? cagrFrom(P + c.fees, end, N) : irrAnnual(flows, warnings),
    annualizedLabel: simple ? 'CAGR' : 'IRR',
    breakdown,
    warnings,
  };
}

export function computeCase(c: InvestmentCase, inflation?: InflationMeta): CaseResult {
  const N = c.months;
  if (!Number.isInteger(N) || N < 1) throw new RangeError('months must be a positive integer');
  if (!(c.inflationFactor > 0)) throw new RangeError('inflationFactor must be > 0');

  const core = c.type === 'real_estate' ? realEstateCore(c) : c.type === 'etf_historical_alternative' ? etfCore(c) : stocksCore(c);
  const F = c.inflationFactor;
  const warnings = [...core.warnings, 'smooth_inflation_model' as const];
  if (!inflation || inflation.status !== 'verified') warnings.push('unverified_inflation');

  let realCashFlowProfit = 0;
  let realContributions = 0;
  for (let m = 0; m <= N; m++) {
    const Fm = inflationFactorAt(F, m, N);
    realCashFlowProfit += (core.flows[m] ?? 0) / Fm;
    realContributions += (core.contributionsByMonth[m] ?? 0) / Fm;
  }

  const profit = core.grossAccumulated - core.contributedCapital;
  const x = dated(core.flows, c.startDate);
  const xr = x ? xirr(x) : null;

  return {
    id: c.id,
    type: c.type,
    months: N,
    years: N / 12,
    flows: core.flows,
    contributedCapital: core.contributedCapital,
    endingAssetValue: core.endingAssetValue,
    distributions: core.distributions,
    grossAccumulated: core.grossAccumulated,
    netTerminalCash: core.netTerminalCash,
    profit,
    roi: core.contributedCapital > 0 ? profit / core.contributedCapital : NaN,
    annualizedReturn: core.annualizedReturn,
    annualizedLabel: core.annualizedLabel,
    annualInflation: annualizedInflation(F, N),
    realAnnualizedReturn: realAnnualized(core.annualizedReturn, F, N),
    realCashFlowProfit,
    realContributions,
    realRoi: realContributions > 0 ? realCashFlowProfit / realContributions : NaN,
    cashHeldPurchasingPower: core.grossAccumulated / F,
    netCashHeldPurchasingPower: core.netTerminalCash === null ? null : core.netTerminalCash / F,
    inflationErosion: core.grossAccumulated - core.grossAccumulated / F,
    xirr: xr?.rate ?? null,
    breakdown: core.breakdown,
    warnings: [...new Set(warnings)],
  };
}

/** Value path for charts. Only cases with a model-defined path get one; ETFs have just start/end (no invented prices). */
export function valuePath(c: InvestmentCase): { month: number; value: number; simulated: boolean }[] {
  if (c.type === 'stocks_hypothetical') {
    const pts = [];
    for (let m = 0; m <= c.months; m++) pts.push({ month: m, value: hypotheticalValue(c.initialCapital, c.annualCagr, m), simulated: true });
    return pts;
  }
  if (c.type === 'etf_historical_alternative') {
    return [
      { month: 0, value: c.initialCapital, simulated: false },
      { month: c.months, value: (c.initialCapital / c.entryPrice) * c.exitPrice, simulated: false },
    ];
  }
  return [];
}

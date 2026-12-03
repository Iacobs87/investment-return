// Data schema and result types. Amounts are EUR, rates are decimals (0.2 = 20%).

export type CaseType = 'real_estate' | 'etf_historical_alternative' | 'stocks_hypothetical';

export interface DatedAmount {
  /** Month index 1..N (month-end). */
  month: number;
  amount: number;
  label?: string;
}

interface BaseCase {
  id: number;
  type: CaseType;
  label: string;
  /** ISO date, first day of the holding period. */
  startDate: string;
  /** Holding period in whole months (N). */
  months: number;
  initialCapital: number;
  /** Cumulative price-index factor F over the whole period (1.10 = +10%). */
  inflationFactor: number;
  /** One-off tax paid at exit (reduces terminal value). Zero is a model assumption, not tax advice. */
  taxes: number;
  /** One-off fees paid at start (added to contributed capital). */
  fees: number;
}

export interface RealEstateCase extends BaseCase {
  type: 'real_estate';
  purchasePrice: number;
  initialFitOut: number;
  monthlyRent: number;
  /** 0..1, share of months the property is rented. */
  occupancy: number;
  /** Later costs C, spread evenly over N month-ends (dates unknown). */
  additionalCosts: number;
  costTiming: string;
  /** Extra dated costs entered in the scenario lab (in addition to C). */
  extraCosts?: DatedAmount[];
  saleEstimate: number;
  /** Optional: reinvest net monthly rent at an explicitly assumed annual rate until exit. */
  reinvestRent?: boolean;
  reinvestmentRate?: number;
}

export interface EtfCase extends BaseCase {
  type: 'etf_historical_alternative';
  ticker: string;
  isin?: string;
  accumulating: boolean;
  currencyHedged: boolean;
  entryPrice: number;
  exitPrice: number;
  entryPriceDate: string | null;
  exitPriceDate: string | null;
  priceStatus: string;
}

export interface StocksCase extends BaseCase {
  type: 'stocks_hypothetical';
  annualCagr: number;
  /** Extra dated contributions (used by the matched-capital comparison). */
  extraContributions?: DatedAmount[];
}

export type InvestmentCase = RealEstateCase | EtfCase | StocksCase;

export interface InflationMeta {
  method: string;
  status: string;
  lastIndexMonth?: string;
  notes?: string;
}

export interface Dataset {
  schemaVersion: 1;
  currency: 'EUR';
  locale: string;
  valuationDate: string;
  lastCompleteRentalMonth?: string;
  /** 'builtin' for the dataset bundled with the site; 'personal' for a file imported in the browser. */
  dataKind?: 'builtin' | 'demo' | 'personal';
  privacy?: string;
  inflation: InflationMeta;
  cases: InvestmentCase[];
  comparisonGroups: number[][];
  strategyGroups: number[][];
}

export type WarningCode =
  | 'irr_no_root'
  | 'irr_multiple_roots'
  | 'irr_multiple_sign_changes'
  | 'unverified_prices'
  | 'unverified_inflation'
  | 'hypothetical_return'
  | 'sale_is_estimate'
  | 'missing_entry_price_date'
  | 'costs_timing_estimated'
  | 'reinvestment_assumed'
  | 'smooth_inflation_model'
  | 'total_loss';

export interface CaseResult {
  id: number;
  type: CaseType;
  months: number;
  years: number;
  /** Monthly cash flows from the investor's view, index 0..N (negative = money in). */
  flows: number[];
  /** Capital put in: P (+ fit-out) + later costs + fees (+ extra contributions). */
  contributedCapital: number;
  /** Ending value of the asset itself (sale estimate, ETF/stock value), after exit taxes. */
  endingAssetValue: number;
  /** Cash distributed during the holding period (collected rent), not reinvested. */
  distributions: number;
  /** Accumulated gross value = ending asset value + distributions. */
  grossAccumulated: number;
  /** Terminal cash if later costs were paid out of rent: S + R − C. Only meaningful for real estate. */
  netTerminalCash: number | null;
  profit: number;
  roi: number;
  /** Annualized nominal return: IRR on monthly flows (real estate) or CAGR (ETF/stocks). Null when undefined. */
  annualizedReturn: number | null;
  annualizedLabel: 'IRR' | 'CAGR';
  annualInflation: number;
  realAnnualizedReturn: number | null;
  /** Σ CF_m / F_m, including initial outflow and exit. */
  realCashFlowProfit: number;
  /** Contributions deflated to start-date money. */
  realContributions: number;
  realRoi: number;
  /** Purchasing power of the terminal sum if held as cash, in start-date money. */
  cashHeldPurchasingPower: number;
  /** Same, using the net terminal cash (real estate only). */
  netCashHeldPurchasingPower: number | null;
  /** Nominal terminal sum minus its deflated value. Not an investment loss. */
  inflationErosion: number;
  /** XIRR (ACT/365) with exact dates under the day-1 assumption. */
  xirr: number | null;
  breakdown: Breakdown;
  warnings: WarningCode[];
}

export interface Breakdown {
  initialInvestment: number;
  fitOut: number;
  laterCosts: number;
  extraCosts: number;
  fees: number;
  taxes: number;
  rentCollected: number;
  /** Ending asset value − initial investment (appreciation of the asset itself). */
  appreciation: number;
  /** Growth of reinvested rent (only when reinvestment is enabled). */
  reinvestmentGain: number;
  grossYieldOnPurchase: number | null;
  grossYieldOnTotalCost: number | null;
  grossYieldOnSale: number | null;
  netYieldOnTotalCost: number | null;
  etfUnits: number | null;
}

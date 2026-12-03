// Validation for imported datasets and edited cases. Messages are Romanian (UI language).
import { monthsBetween, parseIsoDate } from './dates';
import type { Dataset, InvestmentCase } from './types';

export interface FieldError {
  path: string;
  message: string;
}

export type ValidationResult =
  | { ok: true; dataset: Dataset; warnings: FieldError[] }
  | { ok: false; errors: FieldError[] };

export const MAX_MONTHS = 600;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function num(o: Record<string, unknown>, key: string, path: string, errors: FieldError[], opts: { min?: number; gt?: number; max?: number; optional?: boolean } = {}) {
  const v = o[key];
  if (v === undefined && opts.optional) return;
  if (!finite(v)) {
    errors.push({ path: `${path}.${key}`, message: 'trebuie să fie un număr valid' });
    return;
  }
  if (opts.min !== undefined && v < opts.min) errors.push({ path: `${path}.${key}`, message: `trebuie să fie ≥ ${opts.min}` });
  if (opts.gt !== undefined && v <= opts.gt) errors.push({ path: `${path}.${key}`, message: `trebuie să fie > ${opts.gt}` });
  if (opts.max !== undefined && v > opts.max) errors.push({ path: `${path}.${key}`, message: `trebuie să fie ≤ ${opts.max}` });
}

function str(o: Record<string, unknown>, key: string, path: string, errors: FieldError[], nullable = false) {
  const v = o[key];
  if (nullable && v === null) return;
  if (typeof v !== 'string' || v.trim() === '') errors.push({ path: `${path}.${key}`, message: 'trebuie să fie un text nevid' });
}

function dated(o: Record<string, unknown>, key: string, path: string, months: number, errors: FieldError[], allowNegative: boolean) {
  const v = o[key];
  if (v === undefined) return;
  if (!Array.isArray(v)) {
    errors.push({ path: `${path}.${key}`, message: 'trebuie să fie o listă' });
    return;
  }
  v.forEach((item, i) => {
    const p = `${path}.${key}[${i}]`;
    if (!isObj(item)) return errors.push({ path: p, message: 'element invalid' });
    const m = item.month;
    if (!finite(m) || !Number.isInteger(m) || m < 1 || m > months) errors.push({ path: `${p}.month`, message: `luna trebuie să fie între 1 și ${months}` });
    num(item, 'amount', p, errors, allowNegative ? {} : { min: 0 });
  });
}

/** Validate one case. Returns errors (blocking) and warnings (non-blocking). */
export function validateCase(raw: unknown, path = 'caz', valuationDate?: string): { errors: FieldError[]; warnings: FieldError[] } {
  const errors: FieldError[] = [];
  const warnings: FieldError[] = [];
  if (!isObj(raw)) return { errors: [{ path, message: 'cazul trebuie să fie un obiect' }], warnings };
  const o = raw;
  num(o, 'id', path, errors);
  str(o, 'label', path, errors);
  str(o, 'startDate', path, errors);
  const start = typeof o.startDate === 'string' ? parseIsoDate(o.startDate) : null;
  if (typeof o.startDate === 'string' && !start) errors.push({ path: `${path}.startDate`, message: 'dată invalidă (format AAAA-LL-ZZ)' });
  num(o, 'months', path, errors, { min: 1, max: MAX_MONTHS });
  if (finite(o.months) && !Number.isInteger(o.months)) errors.push({ path: `${path}.months`, message: 'trebuie să fie un număr întreg de luni' });
  num(o, 'initialCapital', path, errors, { min: 0 });
  num(o, 'inflationFactor', path, errors, { gt: 0 });
  num(o, 'taxes', path, errors, { min: 0 });
  num(o, 'fees', path, errors, { min: 0 });
  const months = finite(o.months) ? o.months : 0;

  if (start && valuationDate && finite(o.months)) {
    const end = parseIsoDate(valuationDate);
    if (end && Math.abs(monthsBetween(start, end) - o.months) > 1) {
      warnings.push({ path: `${path}.months`, message: `perioada (${o.months} luni) nu corespunde intervalului dintre ${o.startDate} și data evaluării` });
    }
  }

  switch (o.type) {
    case 'real_estate':
      num(o, 'purchasePrice', path, errors, { gt: 0 });
      num(o, 'initialFitOut', path, errors, { min: 0 });
      num(o, 'monthlyRent', path, errors, { min: 0 });
      num(o, 'occupancy', path, errors, { min: 0, max: 1 });
      num(o, 'additionalCosts', path, errors, { min: 0 });
      num(o, 'saleEstimate', path, errors, { min: 0 });
      num(o, 'reinvestmentRate', path, errors, { gt: -1, optional: true });
      dated(o, 'extraCosts', path, months, errors, false);
      if (finite(o.purchasePrice) && finite(o.initialFitOut) && finite(o.initialCapital) && Math.abs(o.purchasePrice + o.initialFitOut - o.initialCapital) > 0.005) {
        warnings.push({ path: `${path}.initialCapital`, message: 'capitalul inițial diferă de preț + amenajare; calculul folosește preț + amenajare' });
      }
      break;
    case 'etf_historical_alternative':
      str(o, 'ticker', path, errors);
      num(o, 'entryPrice', path, errors, { gt: 0 });
      num(o, 'exitPrice', path, errors, { min: 0 });
      str(o, 'priceStatus', path, errors);
      if (o.entryPriceDate !== null && o.entryPriceDate !== undefined && (typeof o.entryPriceDate !== 'string' || !parseIsoDate(o.entryPriceDate))) {
        errors.push({ path: `${path}.entryPriceDate`, message: 'dată invalidă' });
      }
      break;
    case 'stocks_hypothetical':
      num(o, 'annualCagr', path, errors, { gt: -1 });
      dated(o, 'extraContributions', path, months, errors, false);
      break;
    default:
      errors.push({ path: `${path}.type`, message: 'tip necunoscut (real_estate, etf_historical_alternative, stocks_hypothetical)' });
  }
  return { errors, warnings };
}

function groups(o: Record<string, unknown>, key: string, ids: Set<number>, errors: FieldError[]) {
  const v = o[key];
  if (!Array.isArray(v)) return errors.push({ path: key, message: 'trebuie să fie o listă de grupuri' });
  v.forEach((g, i) => {
    if (!Array.isArray(g) || g.some((id) => !ids.has(id as number))) errors.push({ path: `${key}[${i}]`, message: 'conține id-uri de caz inexistente' });
  });
}

export function validateDataset(raw: unknown): ValidationResult {
  const errors: FieldError[] = [];
  const warnings: FieldError[] = [];
  if (!isObj(raw)) return { ok: false, errors: [{ path: '', message: 'fișierul trebuie să conțină un obiect JSON' }] };
  if (raw.schemaVersion !== 1) errors.push({ path: 'schemaVersion', message: 'versiune de schemă nesuportată (aștept 1)' });
  if (raw.currency !== 'EUR') errors.push({ path: 'currency', message: 'doar EUR este suportat' });
  if (typeof raw.valuationDate !== 'string' || !parseIsoDate(raw.valuationDate)) errors.push({ path: 'valuationDate', message: 'dată invalidă' });
  if (!isObj(raw.inflation)) errors.push({ path: 'inflation', message: 'lipsesc metadatele de inflație' });
  if (!Array.isArray(raw.cases) || raw.cases.length === 0) {
    errors.push({ path: 'cases', message: 'lista de cazuri lipsește sau e goală' });
    return { ok: false, errors };
  }
  const ids = new Set<number>();
  raw.cases.forEach((c, i) => {
    const r = validateCase(c, `cases[${i}]`, typeof raw.valuationDate === 'string' ? raw.valuationDate : undefined);
    errors.push(...r.errors);
    warnings.push(...r.warnings);
    if (isObj(c) && finite(c.id)) {
      if (ids.has(c.id)) errors.push({ path: `cases[${i}].id`, message: 'id duplicat' });
      ids.add(c.id);
    }
  });
  groups(raw, 'comparisonGroups', ids, errors);
  groups(raw, 'strategyGroups', ids, errors);
  if (errors.length) return { ok: false, errors };
  const dataset = raw as unknown as Dataset;
  return { ok: true, dataset: { ...dataset, locale: dataset.locale || 'ro-RO' }, warnings };
}

export function parseDatasetJson(text: string): ValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (e) {
    return { ok: false, errors: [{ path: '', message: `JSON invalid: ${(e as Error).message}` }] };
  }
  return validateDataset(parsed);
}

export function isCaseValid(c: InvestmentCase): boolean {
  return validateCase(c).errors.length === 0;
}

// Romanian UI labels for types, warnings and statuses.
import type { CaseType, WarningCode } from '../engine/types';

export const typeLabel: Record<CaseType, string> = {
  real_estate: 'Investiție reală',
  etf_historical_alternative: 'Alternativă istorică · date neverificate',
  stocks_hypothetical: 'Ipotetic',
};

export const typeShort: Record<CaseType, string> = {
  real_estate: 'Imobiliar',
  etf_historical_alternative: 'ETF',
  stocks_hypothetical: 'Acțiuni (ipotetic)',
};

/** Categorical series slot by asset class (fixed: color follows the entity, never its rank). */
export const typeSeries: Record<CaseType, 1 | 2 | 3> = {
  real_estate: 1,
  etf_historical_alternative: 2,
  stocks_hypothetical: 3,
};

export const warningText: Record<WarningCode, string> = {
  irr_no_root: 'IRR indisponibil: fluxurile nu au o rată de actualizare validă (nicio rădăcină).',
  irr_multiple_roots: 'Fluxurile au mai multe IRR posibile; se afișează rădăcina cea mai apropiată de 0%.',
  irr_multiple_sign_changes: 'Fluxurile își schimbă semnul de mai multe ori; IRR poate să nu fie unic.',
  unverified_prices: 'Prețurile ETF nu sunt verificate independent (preluate din discuții anterioare).',
  unverified_inflation: 'Factorii de inflație nu sunt verificați (estimare din discuții anterioare), nu sunt serii HICP oficiale.',
  hypothetical_return: 'Randament ipotetic presupus, nu performanță istorică.',
  sale_is_estimate: 'Prețul de vânzare este o estimare, nu o vânzare realizată.',
  missing_entry_price_date: 'Lipsește data exactă a prețului de intrare.',
  costs_timing_estimated: 'Datele costurilor ulterioare nu sunt cunoscute; sunt repartizate uniform la sfârșit de lună.',
  reinvestment_assumed: 'Chiria netă este reinvestită la o rată presupusă explicit (nu la randament istoric ETF).',
  smooth_inflation_model: 'Inflația lunară este aproximată uniform: F_m = F^(m/N).',
  total_loss: 'Valoarea finală este zero sau negativă (pierdere totală).',
};

export function statusLabel(status: string): { text: string; tone: 'ok' | 'warn' | 'demo' } {
  if (status === 'verified') return { text: 'Verificat', tone: 'ok' };
  if (status.includes('synthetic') || status.includes('demo')) return { text: 'Sintetic (demo)', tone: 'demo' };
  return { text: 'Neverificat', tone: 'warn' };
}

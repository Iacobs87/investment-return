// Display formatting only (ro-RO). Never round inside calculations.
import { parseIsoDate } from '../engine/dates';

const eurFmt = new Intl.NumberFormat('ro-RO', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const eurFmt2 = new Intl.NumberFormat('ro-RO', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numFmt = new Intl.NumberFormat('ro-RO', { maximumFractionDigits: 4 });
const pctFmt = new Intl.NumberFormat('ro-RO', { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const monthFmt = new Intl.DateTimeFormat('ro-RO', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const dateFmt = new Intl.DateTimeFormat('ro-RO', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

const DASH = '—';

export const eur = (v: number | null | undefined, cents = false) =>
  v === null || v === undefined || !Number.isFinite(v) ? DASH : (cents ? eurFmt2 : eurFmt).format(v);

export const pct = (v: number | null | undefined) => (v === null || v === undefined || !Number.isFinite(v) ? 'indisponibil' : pctFmt.format(v));

export const num = (v: number | null | undefined) => (v === null || v === undefined || !Number.isFinite(v) ? DASH : numFmt.format(v));

export const years = (months: number) => `${numFmt.format(Math.round((months / 12) * 100) / 100)} ani`;

export function monthLabel(d: Date): string {
  return monthFmt.format(d);
}

export function dateLabel(iso: string | null | undefined): string {
  if (!iso) return 'necunoscută';
  const d = parseIsoDate(iso);
  return d ? dateFmt.format(d) : iso;
}

/** "apr. 2016 – nov. 2026" for a period starting on startDate and lasting N months. */
export function periodLabel(startDate: string, months: number): string {
  const s = parseIsoDate(startDate);
  if (!s) return startDate;
  const end = new Date(Date.UTC(s.getUTCFullYear(), s.getUTCMonth() + months - 1, 1));
  return `${monthLabel(s)} – ${monthLabel(end)}`;
}

/** Sign word so gains/losses never rely on color alone. */
export function signWord(v: number): 'câștig' | 'pierdere' | 'zero' {
  if (!Number.isFinite(v) || Math.abs(v) < 0.005) return 'zero';
  return v > 0 ? 'câștig' : 'pierdere';
}

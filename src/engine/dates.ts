// Date helpers. All dates are UTC calendar dates (no time zone drift).

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseIsoDate(s: string): Date | null {
  const m = ISO.exec(s);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return null;
  return date;
}

export function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Last day of month m of the holding period (m = 1 → end of the start month). m = 0 → start date. */
export function flowDate(start: Date, m: number): Date {
  if (m === 0) return start;
  return new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + m, 0));
}

/** Whole calendar months from start date to the end of the month before `end`. */
export function monthsBetween(start: Date, end: Date): number {
  return (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + (end.getUTCMonth() - start.getUTCMonth());
}

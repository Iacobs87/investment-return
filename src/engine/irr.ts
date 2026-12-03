// Bracketed root finding for IRR (monthly periods) and XIRR (ACT/365).
// No Newton iteration: we scan for sign changes, then bisect each bracket.

export interface RootResult {
  rate: number | null;
  roots: number[];
  signChanges: number;
}

export function countSignChanges(flows: readonly number[]): number {
  let changes = 0;
  let prev = 0;
  for (const f of flows) {
    if (f === 0 || !Number.isFinite(f)) continue;
    const s = Math.sign(f);
    if (prev !== 0 && s !== prev) changes++;
    prev = s;
  }
  return changes;
}

function bisect(fn: (x: number) => number, lo: number, hi: number): number {
  let flo = fn(lo);
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    const fm = fn(mid);
    if (fm === 0 || (hi - lo) / 2 < 1e-15 * Math.max(1, Math.abs(mid))) return mid;
    if (Math.sign(fm) === Math.sign(flo)) {
      lo = mid;
      flo = fm;
    } else {
      hi = mid;
    }
  }
  return (lo + hi) / 2;
}

/** Find all roots of fn on a log-spaced grid of x in [xMin, xMax]. */
function findRoots(fn: (x: number) => number, xMin: number, xMax: number, steps: number): number[] {
  const roots: number[] = [];
  const a = Math.log(xMin);
  const b = Math.log(xMax);
  let xPrev = xMin;
  let fPrev = fn(xPrev);
  for (let i = 1; i <= steps; i++) {
    const x = Math.exp(a + ((b - a) * i) / steps);
    const f = fn(x);
    if (Number.isFinite(f) && Number.isFinite(fPrev)) {
      if (f === 0) roots.push(x);
      else if (fPrev !== 0 && Math.sign(f) !== Math.sign(fPrev)) roots.push(bisect(fn, xPrev, x));
    }
    xPrev = x;
    fPrev = f;
  }
  return roots;
}

/** Prefer the root closest to zero return when several exist. */
function pick(roots: number[]): number | null {
  if (roots.length === 0) return null;
  return roots.reduce((best, r) => (Math.abs(r) < Math.abs(best) ? r : best));
}

/**
 * Monthly IRR of flows[0..N] (flow m at end of month m).
 * Uses NPV·x^N = Σ CF_m·x^(N−m) with x = 1+r, a polynomial that never divides by tiny numbers.
 */
export function monthlyIrr(flows: readonly number[]): RootResult {
  const signChanges = countSignChanges(flows);
  if (flows.length < 2 || signChanges === 0 || flows.some((f) => !Number.isFinite(f))) {
    return { rate: null, roots: [], signChanges };
  }
  const poly = (x: number) => {
    let acc = 0;
    for (const f of flows) acc = acc * x + f; // Horner: Σ f_m x^(N−m)
    return acc;
  };
  // Monthly r from −95% to +200%.
  const roots = findRoots(poly, 0.05, 3, 2000).map((x) => x - 1);
  return { rate: pick(roots), roots, signChanges };
}

export function annualizeMonthly(monthlyRate: number): number {
  return Math.pow(1 + monthlyRate, 12) - 1;
}

export interface DatedFlow {
  date: Date;
  amount: number;
}

const DAY_MS = 86_400_000;

/** XIRR with ACT/365 day count. Returns an annual rate. */
export function xirr(flows: readonly DatedFlow[]): RootResult {
  const amounts = flows.map((f) => f.amount);
  const signChanges = countSignChanges(amounts);
  if (flows.length < 2 || signChanges === 0 || amounts.some((a) => !Number.isFinite(a))) {
    return { rate: null, roots: [], signChanges };
  }
  const t0 = Math.min(...flows.map((f) => f.date.getTime()));
  const times = flows.map((f) => (f.date.getTime() - t0) / DAY_MS / 365);
  const npv = (x: number) => {
    const lx = Math.log(x);
    let acc = 0;
    for (let i = 0; i < flows.length; i++) acc += amounts[i]! * Math.exp(-times[i]! * lx);
    return acc;
  };
  // Annual r from −99% to +1900%.
  const roots = findRoots(npv, 0.01, 20, 3000).map((x) => x - 1);
  return { rate: pick(roots), roots, signChanges };
}

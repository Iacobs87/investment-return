// Golden values from the handoff (ACCEPTANCE.md) for the built-in dataset.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { computeCase } from '../src/engine/compute';
import { aggregateStrategy } from '../src/engine/aggregate';
import { validateDataset } from '../src/engine/validate';
import type { Dataset } from '../src/engine/types';

const raw = JSON.parse(readFileSync('src/data/cases.json', 'utf8'));
const v = validateDataset(raw);
if (!v.ok) throw new Error(JSON.stringify(v.errors));
const data: Dataset = v.dataset;
const res = data.cases.map((c) => computeCase(c, data.inflation));
const r = (id: number) => res.find((x) => x.id === id)!;

const EUR = 1;
const PP = 0.0002; // 0.02 percentage points

const golden: [number, number, number, number, number, number][] = [
  [1, 120900, 68900, 1.325, 0.093734, 0.068396],
  [2, 114000, 19000, 0.2, 0.134907, 0.102088],
  [3, 301936.81, 251936.81, 5.038736, 0.151465, 0.1248],
  [4, 127262.78, 32262.78, 0.339608, 0.215211, 0.1801],
  [5, 511129.43, 461129.43, 9.222589, 0.2, 0.172201],
  [6, 124880.74, 29880.74, 0.314534, 0.2, 0.165298],
];

describe('golden values (ACCEPTANCE.md)', () => {
  it('validates without errors', () => expect(v.ok).toBe(true));
  for (const [id, gross, profit, roi, ann, real] of golden) {
    it(`case ${id}`, () => {
      const x = r(id);
      expect(Math.abs(x.grossAccumulated - gross)).toBeLessThanOrEqual(EUR);
      expect(Math.abs(x.profit - profit)).toBeLessThanOrEqual(EUR);
      expect(Math.abs(x.roi - roi)).toBeLessThanOrEqual(PP);
      expect(Math.abs(x.annualizedReturn! - ann)).toBeLessThanOrEqual(PP);
      expect(Math.abs(x.realAnnualizedReturn! - real)).toBeLessThanOrEqual(PP);
    });
  }
  it('real cash-flow profit and purchasing power', () => {
    expect(Math.abs(r(1).realCashFlowProfit - 43536.31)).toBeLessThanOrEqual(EUR);
    expect(Math.abs(r(2).realCashFlowProfit - 14272.51)).toBeLessThanOrEqual(EUR);
    expect(Math.abs(r(1).cashHeldPurchasingPower - 89668.47)).toBeLessThanOrEqual(EUR);
    expect(Math.abs(r(2).cashHeldPurchasingPower - 109090.91)).toBeLessThanOrEqual(EUR);
    expect(Math.abs(r(5).cashHeldPurchasingPower - 379091.77)).toBeLessThanOrEqual(EUR);
    expect(Math.abs(r(6).cashHeldPurchasingPower - 119503.1)).toBeLessThanOrEqual(EUR);
  });
  it('strategy aggregates', () => {
    const agg = (ids: number[]) => aggregateStrategy(data.cases.filter((c) => ids.includes(c.id)), res).grossAccumulated;
    expect(Math.abs(agg([1, 2]) - 234900)).toBeLessThanOrEqual(EUR);
    expect(Math.abs(agg([3, 4]) - 429199.59)).toBeLessThanOrEqual(EUR);
    expect(Math.abs(agg([5, 6]) - 636010.18)).toBeLessThanOrEqual(EUR);
  });
});

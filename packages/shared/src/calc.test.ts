import { describe, expect, it } from 'vitest';
import {
  computeEmissions,
  FactorNotFound,
  loadFactors,
  lookupFactor,
  percentChange,
  sumValues,
  UnitMismatch,
} from './calc.js';

const factors = loadFactors();

describe('calc (Rule 2)', () => {
  it('matches the assignment example: 120,000 kWh x 0.71 = 85.2 t', () => {
    const r = computeEmissions(
      120_000,
      'kWh',
      lookupFactor('GRID_ELEC', 'IN', 2025, factors),
    );
    expect(r.kgCo2e).toBe('85200');
    expect(r.tCo2e).toBe('85.200');
  });
  it('converts MWh', () => {
    expect(
      computeEmissions(
        50,
        'MWh',
        lookupFactor('GRID_ELEC', 'IN', 2025, factors),
      ).tCo2e,
    ).toBe('35.500');
  });
  it('falls back to GLOBAL region', () => {
    const f = lookupFactor('DIESEL', 'IN', 2025, factors);
    expect(f.region).toBe('GLOBAL');
    expect(computeEmissions(1000, 'litres', f).tCo2e).toBe('2.680');
  });
  it('throws instead of guessing', () => {
    expect(() => lookupFactor('GRID_ELEC', 'US', 2025, factors)).toThrow(
      FactorNotFound,
    );
  });
  it('rejects unit mismatch and negatives', () => {
    const f = lookupFactor('DIESEL', null, 2025, factors);
    expect(() => computeEmissions(10, 'kWh', f)).toThrow(UnitMismatch);
    expect(() => computeEmissions(-1, 'litre', f)).toThrow(RangeError);
  });
  it('percent change', () => expect(percentChange(200, 150)).toBe('-25.00'));
  it('exact sum (no float error)', () =>
    expect(sumValues(['0.1', '0.2', '621960'])).toBe('621960.3'));
});

describe('factor table (starter emission_factors.csv)', () => {
  it('reads every row with its row number and publisher', () => {
    const f = lookupFactor('GRID_ELEC', 'IN', 2025, factors);
    expect(f).toMatchObject({
      row: 3,
      method: 'location',
      publisher: 'CEA CO2 Baseline Database',
      file: 'emission_factors.csv',
    });
    expect(factors).toHaveLength(5);
  });
  it('starter Q07: Pune April 2025 = 441.59 tCO2e', () => {
    const f = lookupFactor('GRID_ELEC', 'IN', 2025, factors);
    expect(computeEmissions(621960, 'kWh', f).tCo2e).toBe('441.592');
  });
  it('India grid without a year is ambiguous (2024 and 2025)', () => {
    expect(() => lookupFactor('GRID_ELEC', 'IN', null, factors)).toThrow(
      /Ambiguous/,
    );
  });
});

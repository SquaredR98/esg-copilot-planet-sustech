import { describe, expect, it } from 'vitest';
import { computeEmissions, FactorNotFound, loadFactors, lookupFactor, percentChange, UnitMismatch } from './calc.js';
import { maskPii } from './pii.js';
import { quoteInPassage } from './verify.js';

const factors = loadFactors();

describe('calc (Rule 2)', () => {
  it('matches the assignment example: 120,000 kWh x 0.71 = 85.2 t', () => {
    const r = computeEmissions(120_000, 'kWh', lookupFactor('GRID_ELEC', 'IN', 2025, factors));
    expect(r.kgCo2e).toBe('85200');
    expect(r.tCo2e).toBe('85.200');
  });
  it('converts MWh', () => {
    expect(computeEmissions(50, 'MWh', lookupFactor('GRID_ELEC', 'IN', 2025, factors)).tCo2e).toBe('35.500');
  });
  it('falls back to GLOBAL region', () => {
    const f = lookupFactor('DIESEL', 'IN', 2025, factors);
    expect(f.region).toBe('GLOBAL');
    expect(computeEmissions(1000, 'litres', f).tCo2e).toBe('2.680');
  });
  it('throws instead of guessing', () => {
    expect(() => lookupFactor('GRID_ELEC', 'US', 2025, factors)).toThrow(FactorNotFound);
  });
  it('rejects unit mismatch and negatives', () => {
    const f = lookupFactor('DIESEL', null, 2025, factors);
    expect(() => computeEmissions(10, 'kWh', f)).toThrow(UnitMismatch);
    expect(() => computeEmissions(-1, 'litre', f)).toThrow(RangeError);
  });
  it('percent change', () => expect(percentChange(200, 150)).toBe('-25.00'));
});

describe('pii masking', () => {
  it('masks email and phone', () => {
    const r = maskPii('Contact Ramesh at ramesh.k@vendor.com or +91 98765 43210.');
    expect(r.text).not.toContain('ramesh.k@vendor.com');
    expect(r.text).not.toContain('98765');
    expect(r.counts).toEqual({ EMAIL: 1, PHONE: 1 });
  });
  it('leaves years and amounts alone', () => {
    const r = maskPii('In FY2025-26 we used 120,000 kWh; factor 0.71 (2025).');
    expect(r.text).toContain('120,000');
    expect(r.counts).toEqual({});
  });
});

describe('quote verification (Rule 1)', () => {
  const passage = 'Scope 2 accounts for GHG emissions from the gener-\nation of purchased electricity consumed by the company.';
  it('accepts exact quote across a PDF line break', () => {
    expect(quoteInPassage('emissions from the generation of purchased electricity', passage)).toBe(true);
  });
  it('rejects a fabricated quote', () => {
    expect(quoteInPassage('Scope 2 includes all supplier emissions', passage)).toBe(false);
  });
});

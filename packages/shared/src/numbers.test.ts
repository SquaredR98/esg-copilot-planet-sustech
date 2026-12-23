import { describe, expect, it } from 'vitest';
import { isWellFormed, numbersBacked } from './numbers.js';

// Real rows and org01-esg-v2 replies on held-out examples (23 Dec).
const chnSep =
  'facility_code: FAC-CHN; month: 2025-09; electricity_kwh: 418260; ' +
  'diesel_litres: 9240; water_kl: 5670; waste_kg: 37160';

describe('numbersBacked', () => {
  it('drops a wrong figure (56,700 for 5670)', () => {
    const s = 'FAC-CHN used 56,700 kiloliters of water in September 2025. [3]';
    expect(numbersBacked(s, chnSep)).toBe(false);
  });
  it('drops a garbled figure (3,6420 for 36420)', () => {
    expect(numbersBacked('Waste was 3,6420 kg.', 'waste_kg: 36420')).toBe(
      false,
    );
  });
  it('keeps the right figure with or without commas', () => {
    expect(numbersBacked('FAC-CHN used 5,670 kl in 2025-09.', chnSep)).toBe(
      true,
    );
    expect(numbersBacked('Used 12480 MWh.', 'was 12,480 MWh')).toBe(true);
  });
  it('a part of a number is not the number (567 vs 5670)', () => {
    expect(numbersBacked('It used 567 kl.', chnSep)).toBe(false);
  });
  it('exact mode: the number must be written as in the passage', () => {
    expect(numbersBacked('36,420 kg', 'waste_kg: 36420', true)).toBe(false);
    expect(numbersBacked('36420 kg', 'waste_kg: 36420', true)).toBe(true);
    expect(numbersBacked('12,480 MWh', 'was 12,480 MWh', true)).toBe(true);
  });
  it('ignores [n] citations', () => {
    expect(numbersBacked('Used 5670 kl. [3]', chnSep)).toBe(true);
  });
});

describe('isWellFormed', () => {
  it('accepts plain, thousands and Indian grouping', () => {
    for (const n of ['36420', '0.72', '12,480', '1,234,567', '1,23,456'])
      expect(isWellFormed(n)).toBe(true);
  });
  it('rejects commas in the wrong place', () => {
    for (const n of ['3,6420', '12,48', '1,2345'])
      expect(isWellFormed(n)).toBe(false);
  });
});

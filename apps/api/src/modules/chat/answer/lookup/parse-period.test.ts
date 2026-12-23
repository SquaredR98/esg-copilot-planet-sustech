/**
 * What: which months a usage question is about (parse-period.ts).
 */
import { describe, expect, it } from 'vitest';
import { periodOf } from './parse-period.js';

describe('periodOf', () => {
  it('one month: read that row', () => {
    expect(
      periodOf('How much diesel did FAC-CHN use in February 2026?'),
    ).toEqual({ mode: 'month', months: ['2026-02'], label: '2026-02' });
  });

  it('two months and a change word: percent change', () => {
    const p = periodOf(
      'By what percent did FAC-PUNE electricity use change from ' +
        'April 2025 to 2025-05?',
    );
    expect(p).toEqual({
      mode: 'change',
      months: ['2025-04', '2025-05'],
      label: '2025-04 to 2025-05',
    });
  });

  it('a fiscal year: April to March', () => {
    const p = periodOf('Total water used by FAC-CHN in FY2025-26?');
    expect(p?.mode).toBe('total');
    expect(p?.label).toBe('FY2025-26');
    expect(p?.months).toHaveLength(12);
    expect([p?.months[0], p?.months[11]]).toEqual(['2025-04', '2026-03']);
  });

  it('a year alone: January to December', () => {
    const p = periodOf('How much waste did FAC-PUNE produce in 2025?');
    expect([p?.mode, p?.months[0], p?.months[11]]).toEqual([
      'total',
      '2025-01',
      '2025-12',
    ]);
  });

  it('no period at all', () => {
    expect(periodOf('How much diesel did FAC-CHN use?')).toBeUndefined();
  });
});

/**
 * What: the Training page's labels: which statuses keep the page polling,
 *   and how estimates and run times are written.
 */
import { describe, expect, it } from 'vitest';
import { formatDuration, formatHours, isActive } from './training.labels';

describe('training labels', () => {
  it('polls only while a job is queued or running', () => {
    expect(['queued', 'running'].map((s) => isActive(s))).toEqual([
      true,
      true,
    ]);
    expect(['succeeded', 'failed', 'cancelled', undefined].map(isActive))
      .toEqual([false, false, false, false]);
  });

  it('estimate in minutes under an hour', () => {
    expect(formatHours(0.05)).toBe('about 3 min'); // Standard, 75 examples
    expect(formatHours(0.001)).toBe('about 1 min');
    expect(formatHours(2.34)).toBe('about 2.3 h');
  });

  it('run time of a finished job (v3: 159 s)', () => {
    const start = '2026-12-23T07:20:00.000Z';
    expect(formatDuration(start, '2026-12-23T07:22:39.000Z')).toBe(
      '2 min 39 s',
    );
    expect(formatDuration(start, '2026-12-23T07:20:45.000Z')).toBe('45 s');
    expect(formatDuration(null, null)).toBe('—');
  });
});

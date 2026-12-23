/**
 * What: each answer step on its own, with the REAL passage texts and model
 *   sentences from the 23 Dec 2026 trace (see the file headers). No
 *   database, no model: these run in milliseconds.
 */
import { quoteInPassage } from '@esg/shared';
import type { Hit } from '@esg/shared/db';
import { describe, expect, it } from 'vitest';
import { checkSentences } from './check-sentences.js';
import { pickQuotes } from './pick-quotes.js';
import { isRelevant, MIN_RELEVANCE } from './relevance-gate.js';
import { toSource } from './to-source.js';

const ENERGY_NOTE =
  '# Org One energy note FY2025-26\n\nTotal electricity consumed across ' +
  'both plants was 12,480 MWh in FY2025-26, of which 3,120 MWh came from ' +
  'rooftop solar.\nDiesel used in backup generators was 41,500 litres.\n\n' +
  'For questions contact the sustainability lead at [EMAIL] or [PHONE].';
const WATER_FORMAT =
  'Water withdrawal by source (in kilolitres) – with breakup ... ' +
  'i. Freshwater (≤1,000 mg/L Total Dissolved Solids) ii. Seawater';

/** A found passage, with only the fields the steps read. */
function hit(text: string, score: number, page: number | null = 1): Hit {
  return {
    score,
    passage: { text, pageStart: page, sheet: 'Energy', rows: '4' },
    file: {
      id: 'f_908e9356ce0d',
      fileName: 'org01-energy-note.md',
      sha256: 'c2edbcd45169ffff',
    },
  } as unknown as Hit;
}

describe('relevance gate', () => {
  it('real best scores: 0.851 passes, 0.539 does not', () => {
    expect(MIN_RELEVANCE).toBe(0.6);
    expect(isRelevant([hit('a', 0.851), hit('b', 0.606)])).toBe(true);
    expect(isRelevant([hit('a', 0.497), hit('b', 0.539)])).toBe(false);
    expect(isRelevant([])).toBe(false);
  });
});

describe('checkSentences', () => {
  it('keeps the backed sentence, removes the invented figures', () => {
    const hits = [hit(WATER_FORMAT, 0.656), hit(ENERGY_NOTE, 0.6)];
    const r = checkSentences(
      'The total electricity consumed across both plants was 12,480 MWh in ' +
        'FY2025-26, of which 3,120 MWh came from rooftop solar. [1] ' +
        'The Pune plant withdrew 1,000 kilolitres of water in the current ' +
        'financial year and 900 kilolitres in the previous financial year.',
      hits,
    );
    // The model said [1]; the server finds the passage that really backs it.
    expect(r.kept).toEqual([expect.objectContaining({ sourceNo: 2 })]);
    expect(r.kept[0]!.text).not.toContain('[1]');
    expect(r.removed).toHaveLength(1);
    expect(r.removed[0]).toContain('1,000 kilolitres');
  });
});

describe('pickQuotes', () => {
  const kept = [{ text: 'Electricity was 12,480 MWh.', sourceNo: 1 }];
  const hits = [hit(ENERGY_NOTE, 0.851)];

  it("uses the model's quote when it is really in the passage", () => {
    const quote =
      'Total electricity consumed across both plants was 12,480 MWh in ' +
      'FY2025-26';
    const q = pickQuotes(kept, [{ source: 1, quote }], hits);
    expect(q.get(1)).toBe(quote);
  });

  it('otherwise a real sentence of the passage', () => {
    const q = pickQuotes(kept, [{ source: 1, quote: 'Made-up words' }], hits);
    // real text of the passage (line breaks become spaces)
    expect(quoteInPassage(q.get(1)!, ENERGY_NOTE)).toBe(true);
    expect(q.get(1)).toContain('12,480 MWh');
  });
});

describe('toSource', () => {
  it('links the page for documents, the sheet + row for spreadsheets', () => {
    const page = toSource(1, hit(ENERGY_NOTE, 0.8, 1), 'q', true);
    expect(page.openUrl).toBe('/api/files/f_908e9356ce0d/view?page=1');
    expect(page.fileSha256).toBe('c2edbcd45169');
    const sheet = toSource(2, hit('x', 0.8, null), 'q', true);
    expect(sheet.openUrl).toBe(
      '/api/files/f_908e9356ce0d/view?sheet=Energy&row=4',
    );
  });
});

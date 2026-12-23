/**
 * What: the chat page's small rules: which model is picked by default
 *   (the same rule as the API's pick-model.service) and how a source's
 *   place in its file is written.
 */
import { describe, expect, it } from 'vitest';
import { describeLocation } from './chat.labels';
import type { ChatModel } from './chat.types';
import { defaultModelId } from './hooks/use-chat-models';

const model = (id: string, shared: boolean): ChatModel => ({
  id,
  shared,
  status: 'published',
  scores: {},
});

describe('defaultModelId', () => {
  it('own published version first, even if listed after base', () => {
    const models = [model('base', true), model('org01-esg-v3', false)];
    expect(defaultModelId(models)).toBe('org01-esg-v3');
  });
  it('only the shared base (org02) -> base', () => {
    expect(defaultModelId([model('base', true)])).toBe('base');
  });
  it('nothing published -> none', () => {
    expect(defaultModelId([])).toBeUndefined();
  });
});

describe('describeLocation', () => {
  it('a PDF page or a spreadsheet row', () => {
    expect(describeLocation({ page: 2, sheet: null, rows: null })).toBe(
      'page 2',
    );
    expect(
      describeLocation({ page: null, sheet: 'Monthly_Data', rows: '2' }),
    ).toBe('Monthly_Data row 2');
  });
});

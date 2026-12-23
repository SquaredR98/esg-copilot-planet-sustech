/**
 * What: the words the Examples page shows for codes from the API.
 * Used by: ExampleItem, ExampleBody, ExampleFilters, GenerationProgress.
 *
 * Examples:
 *   KIND_LABEL.not_found -> 'Not found'
 *   expectedReply('refuse') -> 'must decline'
 *   describeDropped({ 'no usable fact': 1, 'answer also in another file': 1 })
 *     -> '1 no usable fact, 1 answer also in another file'
 */
import type { Kind } from './examples.types';

export const KIND_LABEL: Record<Kind, string> = {
  qa: 'Question & answer',
  not_found: 'Not found',
  refuse: 'Off topic',
};

export const KIND_HELP: Record<Kind, string> = {
  qa: 'Answers from source [n] and quotes it',
  not_found: 'The answering source was removed: must say not found',
  refuse: 'Not about ESG: must decline',
};

/** The part of KIND_HELP after the colon: what the model must reply. */
export const expectedReply = (kind: Kind) =>
  KIND_HELP[kind].split(': ')[1] ?? '';

// "kept" in the database = waiting for review on screen.
export const STATUS_TABS = [
  { value: 'all', label: 'All' },
  { value: 'kept', label: 'To review' },
  { value: 'approved', label: 'Approved' },
  { value: 'removed', label: 'Removed' },
] as const;

export const describeDropped = (dropped: Record<string, number>) =>
  Object.entries(dropped)
    .map(([reason, n]) => `${n} ${reason}`)
    .join(', ');

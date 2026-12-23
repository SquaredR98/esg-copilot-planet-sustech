/**
 * What: the words the chat page shows for API codes.
 * Used by: AnswerCard, SourceList.
 *
 * Examples:
 *   STATUS_LABEL.partial -> 'Partly supported'
 *   describeLocation({ page: 1 })                     -> 'page 1'
 *   describeLocation({ page: null, sheet: 'Energy', rows: '4' })
 *                                                     -> 'Energy row 4'
 */
import type { ChatAnswer, Source } from './chat.types';

export const STATUS_LABEL: Record<ChatAnswer['status'], string> = {
  answered: 'Answered',
  partial: 'Partly supported',
  not_found: 'Not found',
  needs_clarification: 'Needs clarification',
  refused: 'Off topic',
};

export const describeLocation = (s: Pick<Source, 'page' | 'sheet' | 'rows'>) =>
  s.page != null ? `page ${s.page}` : `${s.sheet} row ${s.rows}`;

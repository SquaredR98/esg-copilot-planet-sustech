/**
 * What: how model values are shown on screen.
 *
 * Examples:
 *   formatOverall({ overall: 0.823 }) -> '82%'
 *   formatOverall({})                 -> '—'   (not tested yet, e.g. 'base')
 *   isGateBlock(409 ApiError) -> true: the Publish button then asks for an
 *     override reason (OverrideDialog)
 *   formatScore(0.656) -> '66%'; formatScore(1, true) -> '1' (a count)
 */
import { ApiError } from '@/lib/api';

export const formatOverall = (scores: Record<string, number>) =>
  scores.overall != null ? `${Math.round(scores.overall * 100)}%` : '—';

/** 409 = the API's quality gate: worse than the live version, or a leak. */
export const isGateBlock = (e: unknown) =>
  e instanceof ApiError && e.status === 409;

/** The scores compared on the results card, in order, with plain names. */
export const SCORE_ROWS: { key: string; label: string; count?: boolean }[] = [
  { key: 'overall', label: 'Correct (all questions)' },
  { key: 'answer_correct', label: 'Correct answers (fact questions)' },
  { key: 'supported', label: 'Answered from the right source' },
  { key: 'not_found_correct', label: 'Correct "not found"' },
  { key: 'refusal_correct', label: 'Politely declines off-topic' },
  { key: 'clarify_correct', label: 'Asks back when unclear' },
  { key: 'leakage_failures', label: 'Leaks (must be 0)', count: true },
];

export const formatScore = (v: number | undefined, count = false) =>
  v == null ? '—' : count ? String(v) : `${Math.round(v * 100)}%`;

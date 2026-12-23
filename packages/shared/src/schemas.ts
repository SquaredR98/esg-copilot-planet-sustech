/**
 * API request/response shapes (Zod). Used by the API for validation + OpenAPI,
 * and by the web app for types.
 */
import { z } from 'zod';

export const Source = z.object({
  id: z.number().int(),
  file: z.string(),
  fileSha256: z.string(),
  page: z.number().int().nullable(),
  sheet: z.string().nullable(),
  rows: z.string().nullable(),
  quote: z.string(),
  openUrl: z.string(),
  checked: z.boolean(),
});
export type Source = z.infer<typeof Source>;

/** A passage search returned (kept in the saved trace for admins). */
export const FoundPassage = z.object({
  file: z.string(),
  page: z.number().int().nullable(),
  sheet: z.string().nullable(),
  rows: z.string().nullable(),
  score: z.number(), // search score: higher = closer
});
export type FoundPassage = z.infer<typeof FoundPassage>;

export const HelperCall = z.object({
  name: z.string(),
  inputs: z.record(z.string(), z.unknown()),
  output: z.record(z.string(), z.unknown()),
});

/** Mirrors assignment section 3.9 */
export const ChatAnswer = z.object({
  answer: z.string(),
  status: z.enum([
    'answered',
    'partial',
    'not_found',
    'needs_clarification',
    'refused',
  ]),
  modelVersion: z.string(),
  sources: z.array(Source),
  helperCalls: z.array(HelperCall),
  requestId: z.string(),
  // Sentences taken out because the sources did not back them (shown to user)
  removedStatements: z.array(z.string()).optional(),
  // Id of the saved answer, so the user can rate it (feedback)
  messageId: z.string().optional(),
  // What search found; saved in the trace, not sent to the user
  found: z.array(FoundPassage).optional(),
});
export type ChatAnswer = z.infer<typeof ChatAnswer>;

export const AskRequest = z.object({
  question: z.string().min(1).max(2000),
  modelVersion: z.string().optional(),
});

export const StartTrainingRequest = z.object({
  datasetVersionId: z.string(),
  // Only named presets (presets.json): the trainer runs PRESETS[preset].
  preset: z.enum(['quick', 'standard']).default('quick'),
});

export const ExamplePatch = z.object({
  question: z.string().trim().min(5).max(500).optional(),
  answer: z.string().trim().min(1).max(2000).optional(),
  status: z.enum(['kept', 'removed', 'approved']).optional(),
});

export const GenerateExamplesRequest = z.object({
  count: z.union([z.literal(20), z.literal(40), z.literal(80)]),
  includeLibrary: z.boolean().default(false),
});

export const PublishRequest = z.object({
  // required when the quality gate fails
  overrideReason: z.string().min(5).optional(),
});

export const FeedbackRequest = z.object({
  rating: z.union([z.literal(1), z.literal(-1)]),
  reason: z.string().max(1000).optional(),
});

/**
 * What: one row of GET /api/models (only the fields the page uses).
 *
 * Example (org01, real 23 Dec):
 *   { id: 'base', baseModel: 'qwen2.5:1.5b-instruct', status: 'published',
 *     scores: {}, shared: true }
 * A trained version looks like id 'org01-esg-v1', shared false,
 * scores { overall: 0.82, … } once its test run has finished.
 */
export interface ModelRow {
  id: string;
  baseModel: string;
  status: string;
  scores: Record<string, number>;
  shared: boolean;
}

/** One question of a test run, as GET /api/models/:id/test-runs gives it. */
export interface TestAnswer {
  id: string; // e.g. 'Q08'
  type: string; // e.g. 'access_control'
  question: string;
  status: string; // the reply's status
  answer: string;
  files: string[];
  correct: boolean;
  supported: boolean;
  leaked: boolean;
}

export interface TestRun {
  id: string;
  testSetVersion: string;
  scores: Record<string, number>;
  exampleAnswers: TestAnswer[];
  createdAt: string;
}

export interface TestRuns {
  running: string | null; // model being tested right now, if any
  runs: TestRun[]; // newest first
}

import presetsJson from './presets.json' with { type: 'json' };

export * from './env.js';
export * from './calc.js';
export * from './pii.js';
export * from './pii-names.js';
export * from './verify.js';
export * from './instructions.js';
export * from './numbers.js';
export * from './prompts.js';
export * from './schemas.js';
export * from './ollama.js';

export type Preset = 'quick' | 'standard';
export const PRESETS = presetsJson.presets;

export function estimateTraining(preset: Preset, exampleCount: number) {
  const p = PRESETS[preset];
  const n = Math.min(exampleCount, p.max_examples) * p.epochs;
  const hours = n / presetsJson.throughput[preset] / 3600;
  return {
    examples: n,
    hours: +hours.toFixed(2),
    usd: +(hours * presetsJson.gpu_usd_per_hour).toFixed(2),
  };
}

/**
 * pg-boss queue names (Node workers). Training is NOT here: the Python trainer
 * polls training_job directly.
 */
export const QUEUES = {
  ingest: 'ingest',
  generateExamples: 'generate-examples',
  evaluate: 'evaluate',
} as const;
export * from './examples.js';

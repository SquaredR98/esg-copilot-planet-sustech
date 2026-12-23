/**
 * Training feature: start a training run and watch it live.
 *
 *   TrainingPage.tsx     the page (layout only)
 *   components/          start card (preset + estimate), latest run (live,
 *                        cancel, loss chart, log), all runs table
 *   hooks/               estimate, job list, one job (polling while it
 *                        runs), start (Idempotency-Key), cancel
 *   training.api.ts      the API calls
 *   training.labels.ts   preset / status words, time formatting
 *   training.types.ts    reply shapes
 */
export { default as TrainingPage } from './TrainingPage';

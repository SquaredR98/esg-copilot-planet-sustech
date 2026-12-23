/**
 * Training feature: start a training run and watch it live.
 *
 *   TrainingPage.tsx     the page (layout only)
 *   components/          job card, status line, loss chart
 *   hooks/               load one job, polling while it runs
 *   training.api.ts      the API call
 *   training.types.ts    reply shape
 */
export { default as TrainingPage } from './TrainingPage';

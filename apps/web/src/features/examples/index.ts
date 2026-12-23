/**
 * Examples feature: generate, review and edit training examples.
 * Other features import ONLY from here.
 *
 *   ExamplesPage.tsx     the page (layout only)
 *   components/          one card / bar / button group / dialog per file
 *   hooks/use-examples.ts  the list + filter (tab, kind, page) + polling
 *   hooks/use-*.ts       generate, approve all, change one example
 *   examples.api.ts      every API call
 *   example-counts.ts    the numbers on the cards (pure functions)
 *   examples.labels.ts   words shown for kinds / statuses
 *   examples.types.ts    reply shapes
 */
export { default as ExamplesPage } from './ExamplesPage';

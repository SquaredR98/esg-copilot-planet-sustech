/**
 * Data feature: upload, files, versions, shared library.
 * Other features import ONLY from here.
 *
 *   DataPage.tsx          the page (layout only)
 *   components/           one card or piece per file
 *   hooks/use-dataset.ts  the dataset + current version (polls while
 *                         files are read) — also used by Examples
 *   hooks/use-*.ts        upload, delete, library
 *   data.api.ts           every API call
 *   data.types.ts         reply shapes
 *   data.labels.ts        words shown for API codes
 */
export { default as DataPage } from './DataPage';
export { useDataset } from './hooks/use-dataset';
export type { Version } from './data.types';

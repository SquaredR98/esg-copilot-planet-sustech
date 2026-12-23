/**
 * Data module: datasets, their versions, uploaded files, the shared library.
 * Other code uses ONLY these exports.
 *
 * Where to look:
 *   data.routes.ts             the URLs and the middleware on each
 *   datasets.controller.ts     HTTP in/out for datasets
 *   files.controller.ts        HTTP in/out for files (upload/delete/view)
 *   datasets.service.ts        dataset rules (404 if not yours)
 *   upload.service.ts          upload -> new version -> ingest job
 *   delete-file.service.ts     delete -> retire versions -> new version
 *   files.service.ts           view a file, list the library
 *   file-type.ts               allowed extensions + magic bytes (415)
 *   store-upload.ts            bytes to disk under the content hash
 *   upload.middleware.ts       multer: one file, size limit
 *   *.repository.ts            the SQL
 *   data.schemas.ts            request shapes
 *
 * What happens after an upload (the worker, apps/worker/src/ingest):
 *   read the file -> mask personal data -> split into passages -> embed
 *   -> status 'ready' + summary. Chat can then find and cite it.
 */
export { dataRouter } from './data.routes.js';
export { requireVersion } from './datasets.service.js';
export { uploadOneFile } from './upload.middleware.js';

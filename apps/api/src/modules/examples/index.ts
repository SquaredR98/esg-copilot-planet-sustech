/**
 * Examples module: the question/answer pairs a model is trained on.
 * Other code uses ONLY these exports.
 *
 * Where to look:
 *   examples.routes.ts        the URLs and the middleware on each
 *   examples.controller.ts    HTTP in/out
 *   generate.service.ts       start generation (409 if busy / not ready)
 *   review.service.ts         list a page + counts, approve all
 *   edit-example.service.ts   edit one; rebuilds prompt + target
 *   upload-pairs.service.ts   upload own Q&A pairs (.jsonl / .csv)
 *     read-pairs.ts, parse-csv.ts   file -> pairs
 *     check-pair.ts           quote on the page? numbers? duplicate?
 *   examples.repository.ts, uploads.repository.ts   the SQL
 *   examples.schemas.ts       request shapes
 *
 * How an example is made (the worker, apps/worker/src/examples/index.ts):
 *   pick a passage -> a teacher model writes a question + answer + quote
 *   -> automatic checks (is it a question? is the quote really in the
 *   passage? personal data? duplicate?) -> the SAME search chat uses picks
 *   the sources -> prompt + target saved, status 'kept' for a person.
 * Kinds: qa (~70%), not_found (the answering file is left out, ~20%),
 *   refuse (off-topic question, ~10%).
 */
export { examplesRouter } from './examples.routes.js';

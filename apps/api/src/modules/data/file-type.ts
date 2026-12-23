/**
 * What: decides whether an uploaded file is a type we can read, from its
 *   name AND its first bytes (the name alone can lie).
 * Called by: upload.service.ts.
 * Calls: nothing.
 *
 * Examples:
 *   checkFileType('report.pdf', <bytes starting "%PDF">) -> '.pdf'
 *   checkFileType('report.pdf', <bytes of a PNG>)
 *     -> throws HttpError(415, 'file content does not match extension')
 *   checkFileType('run.exe', …)
 *     -> throws HttpError(415, 'unsupported type .exe')
 *
 * DOCX and XLSX are zip files, so both start with the zip bytes "PK\x03\x04".
 */
import path from 'node:path';
import { HttpError } from '../../common/http-error.js';

export const ALLOWED_EXTENSIONS = [
  '.pdf',
  '.docx',
  '.xlsx',
  '.csv',
  '.md',
  '.txt',
];
// Question/answer pairs (.jsonl / .csv) are uploaded on the Examples page:
// examples/upload-pairs.service.ts.

const ZIP = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
const MAGIC_BYTES: Record<string, Buffer> = {
  '.pdf': Buffer.from('%PDF'),
  '.docx': ZIP,
  '.xlsx': ZIP,
};

/** Returns the lower-case extension, or throws 415. */
export function checkFileType(fileName: string, bytes: Buffer): string {
  const ext = path.extname(fileName).toLowerCase();
  if (!ALLOWED_EXTENSIONS.includes(ext))
    throw new HttpError(415, `unsupported type ${ext || '(none)'}`);
  const magic = MAGIC_BYTES[ext];
  if (magic && !bytes.subarray(0, magic.length).equals(magic))
    throw new HttpError(415, 'file content does not match extension');
  return ext;
}

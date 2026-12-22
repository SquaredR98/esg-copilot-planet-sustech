// Fails if any line in a tracked source file is longer than MAX characters.
// Prettier breaks long CODE lines, but never comments or long strings;
// this catches those. Long URLs are allowed (they can't be broken).
//
//   node scripts/check-line-length.mjs
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const MAX = 80;
const EXTENSIONS = /\.(ts|tsx|js|mjs|cjs|py|json|ya?ml|css|html)$/;
const SKIP = /(^|\/)(pnpm-lock\.yaml|package\.json|tsconfig[^/]*\.json)$/;
const ALLOWED = /https?:\/\/\S{40,}/; // a long URL can't be wrapped

const files = execFileSync(
  'git',
  ['ls-files', '--cached', '--others', '--exclude-standard'],
  { encoding: 'utf8' },
)
  .split('\n')
  .filter((f) => EXTENSIONS.test(f) && !SKIP.test(f));

let bad = 0;
for (const file of files) {
  let text;
  try {
    text = readFileSync(file, 'utf8');
  } catch {
    continue; // listed by git but deleted on disk
  }
  text.split('\n').forEach((line, i) => {
    if (line.length > MAX && !ALLOWED.test(line)) {
      console.log(`${file}:${i + 1}  ${line.length} chars`);
      bad++;
    }
  });
}

if (bad) {
  console.error(`\n${bad} line(s) longer than ${MAX} characters.`);
  process.exit(1);
}
console.log(`All lines are ${MAX} characters or less.`);

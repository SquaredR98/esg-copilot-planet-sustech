/**
 * What: finds person names to mask. Two rules, both predictable:
 *   1. names spelled out in an email address of the same document:
 *      'karthik.raman@northwind.example' -> 'Karthik Raman'
 *   2. 'Firstname Lastname, <job title>':
 *      'Meera Kulkarni, Facility Manager' -> 'Meera Kulkarni'
 * Used by: pii.ts (maskPii), and the worker before it cuts passages, so a
 *   name is masked on every page of the file, not only next to its email.
 *
 * Real (Vendor_Guidelines.pdf page 3): both site contacts are found by
 *   rule 1 and by rule 2. Known gap: a name with neither (e.g. 'ask Ravi')
 *   is not masked; a name-recognition model would be the next step.
 */
const TITLES = [
  'manager',
  'lead',
  'head',
  'officer',
  'director',
  'engineer',
  'analyst',
  'coordinator',
  'executive',
  'supervisor',
  'reviewer',
  'consultant',
  'owner',
];
// 'manager' -> '[Mm]anager': the title may start with either case, but the
// name itself must be capitalised (no 'i' flag on the whole pattern).
const anyCase = (w: string) => `[${w[0]!.toUpperCase()}${w[0]}]${w.slice(1)}`;
const NAME_WITH_TITLE = new RegExp(
  String.raw`\b([A-Z][a-z]+ [A-Z][a-z]+),\s*(?:[A-Z][a-z]+\s+){0,2}` +
    `(?:${TITLES.map(anyCase).join('|')}|CFO|CEO|COO)\\b`,
  'g',
);
// Capitalised words that are roles or places, never names (real false
// positive: 'Facility Data Owner, Site Reviewer' in the starter SOP).
const NOT_NAMES = new Set([
  ...TITLES,
  'data',
  'site',
  'facility',
  'plant',
  'office',
  'team',
  'sustainability',
  'finance',
  'procurement',
  'department',
  'company',
  'vendor',
  'board',
  'group',
  'unit',
]);
const isName = (n: string) =>
  n.split(' ').every((w) => !NOT_NAMES.has(w.toLowerCase()));
const EMAIL_NAME = /\b([a-z]{2,})[._]([a-z]{2,})@[a-z0-9.-]+\.[a-z]{2,}/gi;

const titleCase = (w: string) => w[0]!.toUpperCase() + w.slice(1).toLowerCase();

/** 'karthik.raman@x.example, ops@x.example' -> ['Karthik Raman'] */
export function namesFromEmails(text: string): string[] {
  const names = [...text.matchAll(EMAIL_NAME)].map(
    (m) => `${titleCase(m[1]!)} ${titleCase(m[2]!)}`,
  );
  return [...new Set(names)];
}

/** 'Meera Kulkarni, Facility\nManager' -> ['Meera Kulkarni'] */
export function namesWithTitle(text: string): string[] {
  const names = [...text.matchAll(NAME_WITH_TITLE)].map((m) => m[1]!);
  return [...new Set(names.filter(isName))];
}

/** Every name of the document, longest first (so it replaces whole). */
export function findNames(text: string): string[] {
  const all = [...namesFromEmails(text), ...namesWithTitle(text)];
  return [...new Set(all)].sort((a, b) => b.length - a.length);
}

/** 'Karthik Raman' -> matches 'Karthik Raman', 'KARTHIK\nRAMAN' */
export const nameRegex = (name: string) =>
  new RegExp(
    String.raw`\b` + name.split(' ').join(String.raw`\s+`) + String.raw`\b`,
    'gi',
  );

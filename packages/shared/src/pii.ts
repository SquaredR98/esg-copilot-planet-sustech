/**
 * Mask personal data and secrets before text is stored, indexed, sent to the AI
 * or used for training. Regex covers emails, phones, keys and Indian PAN.
 * Person names need NER — TODO: decide (e.g. a small NER model via Ollama, or
 * accept + document the gap in SECURITY.md).
 *
 * Phones: ESG documents are full of digit runs that LOOK like phone numbers
 * ("2016 413-1" = year + GRI disclosure code). So a number only counts as a
 * phone if it starts with '+', follows a label (Tel, Phone, Mobile, ...), or is
 * a 10-digit Indian mobile. Known gap: an unlabelled local landline without '+'
 * (e.g. "022 2659 8100" alone in a sentence) is not masked.
 */
// Words that announce a phone number (pattern 2 below)
const PHONE_WORDS = [
  'tel(?:ephone)?',
  'phone',
  'ph',
  'mob(?:ile)?',
  'cell',
  'fax',
];
const PHONE_LABEL = String.raw`\b(?:` + PHONE_WORDS.join('|') + ')';
// don't stop in the middle of a longer number
const NUMBER_END = String.raw`(?![\w.,]?\d)`;
const PATTERNS: [kind: string, re: RegExp][] = [
  ['EMAIL', /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g],
  // 1. international format: +31(0) 20 531 00 00, +91 98765 43210
  [
    'PHONE',
    new RegExp(String.raw`(?<![\w+])\+\d[\d\s().-]{6,18}\d` + NUMBER_END, 'g'),
  ],
  // 2. after a label: "Ph: 022 2659 8100", "Mobile - 98765 43210" (only the
  //    number is replaced)
  [
    'PHONE',
    new RegExp(
      `(?<=${PHONE_LABEL}` +
        String.raw`\.?\s*(?:no\.?|number)?\s*[:.-]?\s*)` +
        String.raw`\(?\d[\d\s().-]{6,18}\d` +
        NUMBER_END,
      'gi',
    ),
  ],
  // 3. bare Indian mobile: 10 digits starting 6-9, optionally split 5+5
  [
    'PHONE',
    new RegExp(
      String.raw`(?<![\w.,+-])[6-9]\d{4}[\s-]?\d{5}` + NUMBER_END,
      'g',
    ),
  ],
  ['API_KEY', /\b(?:sk|pk|api|key|token)[-_][A-Za-z0-9_-]{16,}\b/gi],
  ['AWS_KEY', /\bAKIA[0-9A-Z]{16}\b/g],
  ['PAN', /\b[A-Z]{5}\d{4}[A-Z]\b/g],
];

export function maskPii(text: string): {
  text: string;
  counts: Record<string, number>;
} {
  const counts: Record<string, number> = {};
  let out = text;
  for (const [kind, re] of PATTERNS) {
    out = out.replace(re, (m) => {
      if (kind === 'PHONE') {
        const digits = m.replace(/\D/g, '').length;
        if (digits < 8 || digits > 15) return m;
      }
      counts[kind] = (counts[kind] ?? 0) + 1;
      return `[${kind}]`;
    });
  }
  return { text: out, counts };
}

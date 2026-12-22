/**
 * Mask personal data and secrets before text is stored, indexed, sent to the AI or used for training.
 * Regex covers emails, phones, keys and Indian PAN. Person names need NER —
 * TODO: decide (e.g. a small NER model via Ollama, or accept + document the gap in SECURITY.md).
 */
const PATTERNS: Record<string, RegExp> = {
  EMAIL: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
  // digit run with separators; the 8-15 digit check below leaves years and amounts alone
  PHONE: /(?<![\w.,])\+?\(?\d[\d\s()-]{6,18}\d(?![\w.,]?\d)/g,
  API_KEY: /\b(?:sk|pk|api|key|token)[-_][A-Za-z0-9_-]{16,}\b/gi,
  AWS_KEY: /\bAKIA[0-9A-Z]{16}\b/g,
  PAN: /\b[A-Z]{5}\d{4}[A-Z]\b/g,
};

export function maskPii(text: string): { text: string; counts: Record<string, number> } {
  const counts: Record<string, number> = {};
  let out = text;
  for (const [kind, re] of Object.entries(PATTERNS)) {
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

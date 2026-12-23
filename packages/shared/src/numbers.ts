/**
 * What: the number rule. Every number in an answer must be a WHOLE number
 *   of the passage that backs it, with sensible commas.
 * Used by: verify.ts wordSupport (chat, every answer sentence) and the
 *   worker's qa-checks.ts (generated examples, exact mode).
 *
 * Real cases (org01-esg-v2 on held-out examples, 23 Dec), passage row
 *   'facility_code: FAC-CHN; month: 2025-09; … water_kl: 5670; …':
 *   numbersBacked('… used 56,700 kiloliters …', row) -> false (not 5670)
 *   numbersBacked('… 3,6420 kilograms …', 'waste_kg: 36420') -> false
 *     (commas in the wrong place: a garbled number is not shown)
 *   numbersBacked('… 36,420 kilograms …', 'waste_kg: 36420') -> true
 *   numbersBacked('… 567 …', 'water_kl: 5670') -> false (before 23 Dec a
 *     substring match let this through)
 *   exact mode (training data): '36,420' vs passage '36420' -> false, so
 *     the model is never taught to add commas itself.
 */

/** '12,480 MWh in FY2025-26.' -> ['12,480', '2025', '26'] */
export const numberTokens = (s: string) =>
  (s.match(/\d[\d,.]*/g) ?? []).map((n) => n.replace(/[,.]+$/, ''));

const PLAIN = /^\d+(\.\d+)*$/;
const THOUSANDS = /^\d{1,3}(,\d{3})+(\.\d+)?$/; // 1,234,567.5
const INDIAN = /^\d{1,2}(,\d{2})*,\d{3}(\.\d+)?$/; // 1,23,456

export const isWellFormed = (n: string) =>
  PLAIN.test(n) || THOUSANDS.test(n) || INDIAN.test(n);

/** The passage's numbers without commas; a list like '1,2,3' gives 1 2 3. */
function passageNumbers(passage: string, exact: boolean) {
  const set = new Set<string>();
  for (const n of numberTokens(passage)) {
    set.add(exact ? n : n.replace(/,/g, ''));
    if (!isWellFormed(n)) n.split(',').forEach((part) => set.add(part));
  }
  return set;
}

/** True when every number of `sentence` is a number of `passage`. */
export function numbersBacked(
  sentence: string,
  passage: string,
  exact = false,
): boolean {
  const have = passageNumbers(passage, exact);
  return numberTokens(sentence.replace(/\[\d+\]/g, '')).every(
    (n) => isWellFormed(n) && have.has(exact ? n : n.replace(/,/g, '')),
  );
}

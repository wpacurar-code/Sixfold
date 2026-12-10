/**
 * Search scoring for the editor's pickers. cmdk's default fuzzy matcher treats long keyword
 * text (item and move effects) as a bag of letters, so almost every query matches everything.
 * This scorer only accepts whole-substring matches and ranks them: name prefix, word prefix in
 * the name, anywhere in the name, then the secondary terms (type, category, effect).
 */

const normalize = (text: string): string =>
  text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Score in 0…1 for cmdk's `filter` (0 hides the row). */
export function scoreMatch(query: string, name: string, extra: readonly string[] = []): number {
  const q = normalize(query);
  if (q.length === 0) return 1;
  const n = normalize(name);
  if (n === q) return 1;
  if (n.startsWith(q)) return 0.9;
  if (n.split(/[\s-]+/).some((word) => word.startsWith(q))) return 0.8;
  if (n.includes(q)) return 0.7;
  const compact = n.replace(/[\s-]+/g, '');
  if (compact.includes(q.replace(/[\s-]+/g, ''))) return 0.6;
  const terms = extra.map(normalize);
  if (terms.some((term) => term.startsWith(q))) return 0.4;
  if (terms.some((term) => term.includes(q))) return 0.2;
  return 0;
}

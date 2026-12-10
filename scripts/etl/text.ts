/** Normalisation of upstream prose (flavor text, effects, names). */

/**
 * Collapses Game Boy-era layout characters into plain prose: soft hyphens mark optional line
 * breaks inside a word (`sun­\nlight` → `sunlight`), and `\f` / `\n` / runs of spaces
 * become single spaces.
 */
export function normalizeWhitespace(text: string): string {
  return text.replace(/­\s*/g, '').replace(/\s+/g, ' ').trim();
}

const titleCase = (id: string): string =>
  id
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

/**
 * Cleans PokeAPI effect prose:
 * - `$effect_chance` → the move's effect chance;
 * - link markup `[label]{kind:id}` → `label`, or the title-cased id when the label is empty
 *   (`[]{type:fire}` → `Fire`);
 * - whitespace normalised.
 */
export function cleanProse(text: string | null, effectChance: number | null = null): string {
  if (text === null) return '';
  const withChance =
    effectChance === null ? text : text.replaceAll('$effect_chance', String(effectChance));
  const unlinked = withChance.replace(
    /\[([^\]]*)\]\{[a-z-]+:([a-z0-9-]+)\}/g,
    (_match, label: string, id: string) => (label === '' ? titleCase(id) : label),
  );
  return normalizeWhitespace(unlinked);
}

/**
 * Coerces an upstream identifier into the schema's kebab-case slug: some identifiers use a
 * double hyphen as a variant separator (`breakneck-blitz--physical`).
 */
export function toSlug(identifier: string): string {
  return identifier.replace(/-{2,}/g, '-').replace(/^-|-$/g, '');
}

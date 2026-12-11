/**
 * Form logic: classification, battle-form bases and Mega Stone resolution.
 *
 * Identifiers follow `<species>[-<form tokens>]`, e.g. `charizard-mega-x`,
 * `darmanitan-galar-zen`, `urshifu-rapid-strike-gmax`.
 */
import type { FormKind } from '../../../src/data/schema.ts';
import type { Row } from '../tables.ts';

const REGIONAL_TOKENS: ReadonlySet<string> = new Set(['alola', 'galar', 'hisui', 'paldea']);

/** Tokens after the species prefix: `charizard-mega-x` (species `charizard`) → `[mega, x]`. */
export function formTokens(slug: string, speciesSlug: string): string[] {
  if (slug === speciesSlug) return [];
  if (!slug.startsWith(`${speciesSlug}-`)) {
    throw new Error(`Pokémon "${slug}" does not start with its species "${speciesSlug}"`);
  }
  return slug.slice(speciesSlug.length + 1).split('-');
}

/**
 * Removes the species' default-form tokens when they occur as a contiguous run:
 * `[galar, standard]` minus `[standard]` → `[galar]`, `[single, strike, gmax]` minus
 * `[single, strike]` → `[gmax]`, while `[rapid, strike]` is left untouched.
 */
export function withoutDefaultTokens(
  tokens: readonly string[],
  defaultTokens: readonly string[],
): string[] {
  const n = defaultTokens.length;
  if (n === 0) return [...tokens];
  for (let start = 0; start + n <= tokens.length; start++) {
    if (defaultTokens.every((token, i) => tokens[start + i] === token)) {
      return [...tokens.slice(0, start), ...tokens.slice(start + n)];
    }
  }
  return [...tokens];
}

export interface FormFlags {
  readonly slug: string;
  readonly speciesSlug: string;
  readonly isDefault: boolean;
  readonly battleOnly: boolean;
  readonly isMega: boolean;
}

export function classifyForm(form: FormFlags): FormKind {
  const tokens = formTokens(form.slug, form.speciesSlug);
  const last = tokens.at(-1);
  if (form.isMega) return 'mega';
  if (last === 'primal') return 'primal';
  if (last === 'gmax') return 'gmax';
  if (form.battleOnly) return 'battle';
  if (form.isDefault) return 'default';
  // `pikachu-alola-cap` names a cap, not an Alolan variant.
  const regional = tokens.some((token) => REGIONAL_TOKENS.has(token)) && !tokens.includes('cap');
  return regional ? 'regional' : 'alternate';
}

/**
 * Chooses the `pokemon_forms` row describing a Pokémon: its default form row, else the first by
 * `form_order`. Cosmetic extra rows (Unown letters, Vivillon patterns) are thereby ignored.
 */
export function pickFormRow(rows: readonly Row<'pokemon_forms'>[]): Row<'pokemon_forms'> | null {
  const sorted = [...rows].sort(
    (a, b) => Number(b.is_default) - Number(a.is_default) || a.form_order - b.form_order,
  );
  return sorted[0] ?? null;
}

export interface FormRef {
  readonly id: number;
  readonly slug: string;
  readonly isDefault: boolean;
}

/**
 * Finds the team-eligible Pokémon a battle-only form transforms from.
 *
 * A non-default candidate matches when all of its distinguishing tokens (see
 * `withoutDefaultTokens`) appear in the battle form's tokens: `darmanitan-galar-zen` → `darmanitan-galar-standard`,
 * `meowstic-female-mega` → `meowstic-female`. The most specific match wins; otherwise the
 * species' default form is the base.
 */
export function findBattleFormBase(
  battleSlug: string,
  speciesSlug: string,
  candidates: readonly FormRef[],
): FormRef | null {
  const battleTokens = new Set(formTokens(battleSlug, speciesSlug));
  const defaultForm = candidates.find((c) => c.isDefault) ?? null;
  const defaultTokens = defaultForm ? formTokens(defaultForm.slug, speciesSlug) : [];
  let best: { ref: FormRef; score: number } | null = null;
  for (const candidate of candidates) {
    if (candidate.isDefault) continue;
    const distinguishing = withoutDefaultTokens(
      formTokens(candidate.slug, speciesSlug),
      defaultTokens,
    );
    const matches =
      distinguishing.length > 0 && distinguishing.every((token) => battleTokens.has(token));
    if (matches && (best === null || distinguishing.length > best.score)) {
      best = { ref: candidate, score: distinguishing.length };
    }
  }
  return best?.ref ?? defaultForm;
}

const VARIANT_TOKENS: ReadonlySet<string> = new Set(['x', 'y', 'z']);

/** `charizard-mega-x` → `x`; `garchomp-mega` → `''`. */
function megaVariant(tokens: readonly string[]): string {
  const last = tokens.at(-1) ?? '';
  return VARIANT_TOKENS.has(last) && tokens.at(-2) === 'mega' ? last : '';
}

/** Splits a stone slug into stem and variant: `charizardite-x` → `{charizard, x}`. */
function stoneParts(slug: string): { stem: string; variant: string } {
  const match = /^(.*?)ite(?:-([xyz]))?$/.exec(slug);
  return { stem: match?.[1] ?? slug, variant: match?.[2] ?? '' };
}

function commonPrefixLength(a: string, b: string): number {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
}

/** Minimum shared prefix between stone stem and species name to accept a match. */
const MIN_STEM_MATCH = 4;

/**
 * Resolves the Mega Stone of a Mega form by name: among stones with the same X/Y/Z variant, the
 * stem sharing the longest prefix with the species identifier wins (`blastoisinite` ↔
 * `blastoise`, `latiosite` beats `latiasite` for Latios). Returns `null` when no stone matches
 * unambiguously; such forms must be listed in `overrides/forms.ts`.
 */
export function resolveMegaStone(
  megaSlug: string,
  speciesSlug: string,
  stones: readonly { id: number; slug: string }[],
): number | null {
  const variant = megaVariant(formTokens(megaSlug, speciesSlug));
  const species = speciesSlug.replaceAll('-', '');
  const scored = stones
    .map((stone) => ({ stone, ...stoneParts(stone.slug) }))
    .filter((s) => s.variant === variant)
    .map((s) => ({ id: s.stone.id, score: commonPrefixLength(s.stem, species) }))
    .sort((a, b) => b.score - a.score);
  const [first, second] = scored;
  if (first === undefined || first.score < MIN_STEM_MATCH) return null;
  return second?.score === first.score ? null : first.id;
}

/** The regional token of a form (`darmanitan-galar-standard` → `galar`), ignoring Pikachu caps. */
export function regionalToken(slug: string, speciesSlug: string): string | null {
  const tokens = formTokens(slug, speciesSlug);
  if (tokens.includes('cap')) return null;
  return tokens.find((token) => REGIONAL_TOKENS.has(token)) ?? null;
}

/**
 * The pre-evolution form a Pokémon evolves from, among the team-eligible forms of its
 * pre-evolution species: the form with the same regional token (Galarian Darmanitan ←
 * Galarian Darumaka, `-galar-standard` included), else the species' default form. Evolutions
 * that only exist from a regional form but are default forms themselves (Clodsire, Obstagoon…)
 * cannot be derived from identifiers and are curated in `overrides/evolutions.ts`.
 */
export function findPreEvolutionForm(
  slug: string,
  speciesSlug: string,
  preSpeciesSlug: string,
  candidates: readonly FormRef[],
): FormRef | null {
  const token = regionalToken(slug, speciesSlug);
  const sorted = [...candidates].sort((a, b) => a.id - b.id);
  const regional =
    token === null
      ? undefined
      : sorted.find((c) => regionalToken(c.slug, preSpeciesSlug) === token);
  return regional ?? sorted.find((c) => c.isDefault) ?? null;
}

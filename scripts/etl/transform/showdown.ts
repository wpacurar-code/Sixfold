/**
 * Pokémon Showdown species names, derived from PokeAPI identifiers.
 *
 * Default forms use the plain English species name ("Mr. Mime", "Farfetch’d", "Flabébé").
 * Other forms append their Title-Cased form tokens, minus the tokens of the species' default
 * form (`toxtricity-amped-gmax` → `Toxtricity-Gmax`) and tokens Showdown omits
 * (`tauros-paldea-combat-breed` → `Tauros-Paldea-Combat`).
 */
import {
  SHOWDOWN_DROPPED_TOKENS,
  SHOWDOWN_NAME_OVERRIDES,
  SHOWDOWN_TOKEN_RENAMES,
} from '../overrides/showdown-names.ts';
import { formTokens, withoutDefaultTokens } from './forms.ts';

const capitalize = (token: string) => token.charAt(0).toUpperCase() + token.slice(1);

export interface ShowdownNameInput {
  readonly slug: string;
  readonly speciesSlug: string;
  readonly speciesName: string;
  readonly isDefault: boolean;
  /** Identifier of the species' default Pokémon, e.g. `toxtricity-amped`. */
  readonly defaultSlug: string;
}

export function showdownName(input: ShowdownNameInput): string {
  const override = SHOWDOWN_NAME_OVERRIDES[input.slug];
  if (override !== undefined) return override;
  if (input.isDefault) return input.speciesName;
  const suffix = withoutDefaultTokens(
    formTokens(input.slug, input.speciesSlug),
    formTokens(input.defaultSlug, input.speciesSlug),
  )
    .filter((token) => !SHOWDOWN_DROPPED_TOKENS.has(token))
    .map((token) => SHOWDOWN_TOKEN_RENAMES[token] ?? capitalize(token));
  return [input.speciesName, ...suffix].join('-');
}

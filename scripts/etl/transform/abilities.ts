/** abilities.json: main-series abilities with English names and short effects. */
import type { Ability } from '../../../src/data/schema.ts';
import { ENGLISH } from '../config.ts';
import type { Tables } from '../tables.ts';
import { cleanProse } from '../text.ts';
import { must } from '../util.ts';

export function buildAbilities(t: Tables): Ability[] {
  const names = new Map(
    t.ability_names
      .filter((r) => r.local_language_id === ENGLISH)
      .map((r) => [r.ability_id, r.name]),
  );
  const effects = new Map(
    t.ability_prose
      .filter((r) => r.local_language_id === ENGLISH)
      .map((r) => [r.ability_id, r.short_effect]),
  );
  return t.abilities
    .filter((ability) => ability.is_main_series)
    .map((ability) => ({
      id: ability.id,
      slug: ability.identifier,
      name: must(names, ability.id, 'ability name'),
      generation: ability.generation_id,
      shortEffect: cleanProse(effects.get(ability.id) ?? null),
    }))
    .sort((a, b) => a.id - b.id);
}

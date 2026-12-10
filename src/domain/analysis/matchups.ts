import type { TypeSlug } from '@/data/schema';
import type { GameContext } from '@/domain/context';
import { effectiveness } from '@/domain/types/effectiveness';

type AbilityEffect =
  | { readonly kind: 'immune'; readonly types: readonly TypeSlug[]; readonly sinceGen?: number }
  | { readonly kind: 'scale'; readonly types: readonly TypeSlug[]; readonly factor: number }
  | { readonly kind: 'wonder-guard' };

/**
 * Defensive ability effects, keyed by ability slug. Lightning Rod and Storm Drain only grant
 * immunity from Gen 5 (before that they merely redirect).
 */
const ABILITY_EFFECTS: Readonly<Record<string, readonly AbilityEffect[]>> = {
  levitate: [{ kind: 'immune', types: ['ground'] }],
  'earth-eater': [{ kind: 'immune', types: ['ground'] }],
  'flash-fire': [{ kind: 'immune', types: ['fire'] }],
  'well-baked-body': [{ kind: 'immune', types: ['fire'] }],
  'water-absorb': [{ kind: 'immune', types: ['water'] }],
  'storm-drain': [{ kind: 'immune', types: ['water'], sinceGen: 5 }],
  'dry-skin': [
    { kind: 'immune', types: ['water'] },
    { kind: 'scale', types: ['fire'], factor: 1.25 },
  ],
  'volt-absorb': [{ kind: 'immune', types: ['electric'] }],
  'lightning-rod': [{ kind: 'immune', types: ['electric'], sinceGen: 5 }],
  'motor-drive': [{ kind: 'immune', types: ['electric'] }],
  'sap-sipper': [{ kind: 'immune', types: ['grass'] }],
  'thick-fat': [{ kind: 'scale', types: ['fire', 'ice'], factor: 0.5 }],
  heatproof: [{ kind: 'scale', types: ['fire'], factor: 0.5 }],
  'purifying-salt': [{ kind: 'scale', types: ['ghost'], factor: 0.5 }],
  'wonder-guard': [{ kind: 'wonder-guard' }],
};

/** Slugs of the abilities `defenseMultiplier` understands. */
export const DEFENSIVE_ABILITY_SLUGS: readonly string[] = Object.keys(ABILITY_EFFECTS);

function applyEffect(effect: AbilityEffect, attacker: TypeSlug, base: number, gen: number) {
  switch (effect.kind) {
    case 'immune':
      return effect.types.includes(attacker) && gen >= (effect.sinceGen ?? 0) ? 0 : base;
    case 'scale':
      return effect.types.includes(attacker) ? base * effect.factor : base;
    case 'wonder-guard':
      return base > 1 ? base : 0;
  }
}

/**
 * Damage multiplier of an `attacker`-type move against a defender with `types` and (optionally)
 * an ability, in the game's generation. Abilities only count in games that have them. Results
 * can fall outside the pure type-chart set (e.g. 1.25 or 5 with Dry Skin).
 */
export function defenseMultiplier(
  attacker: TypeSlug,
  types: readonly TypeSlug[],
  abilityId: number | null,
  ctx: GameContext,
): number {
  const gen = ctx.game.generation;
  const base = effectiveness(ctx.data.typeChart, gen, attacker, types);
  if (abilityId === null || !ctx.game.features.abilities) return base;
  const slug = ctx.data.abilities.get(abilityId)?.slug;
  const effects = slug === undefined ? undefined : ABILITY_EFFECTS[slug];
  return (effects ?? []).reduce((value, effect) => applyEffect(effect, attacker, value, gen), base);
}

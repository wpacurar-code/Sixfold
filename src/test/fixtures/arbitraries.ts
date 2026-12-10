/** fast-check arbitraries producing members that are well-formed for a fixture game. */
import fc from 'fast-check';

import { TYPE_SLUGS, type StatTuple } from '@/data/schema';
import { poolEntries } from '@/domain/pool/availability';
import { learnableMoves } from '@/domain/pool/learnable';
import { resolvePokemon } from '@/domain/game/resolve';
import { NATURE_SLUGS, type TeamMember } from '@/domain/team/model';

import { fixtureContext, type FixtureGameSlug } from './data';

const statTuple = (max: number): fc.Arbitrary<StatTuple> =>
  fc.tuple(fc.nat(max), fc.nat(max), fc.nat(max), fc.nat(max), fc.nat(max), fc.nat(max));

const NICKNAME_CHARS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 .-é'.split(
  '',
);

/** Nicknames Showdown can round-trip: no `@`, parentheses or surrounding whitespace. */
export const nicknameArb: fc.Arbitrary<string | null> = fc.option(
  fc
    .string({
      unit: fc.constantFrom(...NICKNAME_CHARS),
      minLength: 1,
      maxLength: 24,
    })
    .map((s) => s.trim())
    .filter((s) => s.length > 0),
);

/** Members of the game's pool with learnable moves, legal abilities and in-range spreads. */
export function memberArb(game: FixtureGameSlug): fc.Arbitrary<TeamMember> {
  const ctx = fixtureContext(game);
  const { features } = ctx.game;
  const gen12 = features.statSystem === 'gen12';
  const pool = poolEntries(ctx, { dexes: 'all', includeTransfers: true });
  return fc.constantFrom(...pool).chain((entry) => {
    const resolved = resolvePokemon(entry, ctx.game);
    const abilityIds = [resolved.abilities.primary, resolved.abilities.secondary].filter(
      (id): id is number => id !== null,
    );
    const moveIds = learnableMoves(entry.id, ctx).map((m) => m.moveId);
    const moveSlot = fc.option(fc.constantFrom(...moveIds));
    return fc.record({
      uid: fc.constant(`m-${entry.id}`),
      pokemonId: fc.constant(entry.id),
      nickname: nicknameArb,
      level: fc.integer({ min: 1, max: 100 }),
      gender: fc.constantFrom(null, 'M' as const, 'F' as const),
      shiny: fc.boolean(),
      abilityId:
        abilityIds.length > 0 ? fc.option(fc.constantFrom(...abilityIds)) : fc.constant(null),
      itemId:
        ctx.shard.items.length > 0
          ? fc.option(fc.constantFrom(...ctx.shard.items))
          : fc.constant(null),
      nature: features.natures ? fc.option(fc.constantFrom(...NATURE_SLUGS)) : fc.constant(null),
      evs: statTuple(252),
      ivs: statTuple(gen12 ? 15 : 31),
      moves: fc.tuple(moveSlot, moveSlot, moveSlot, moveSlot),
      teraType: features.tera
        ? fc.option(fc.constantFrom(...TYPE_SLUGS, 'stellar' as const))
        : fc.constant(null),
      battleFormId: fc.constant(null),
    });
  });
}

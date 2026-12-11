import type { GameContext } from '@/domain/context';
import { resolvePokemon } from '@/domain/game/resolve';
import { learnsetFor } from '@/domain/pool/learnable';
import type { Game } from '@/data/schema';
import { defaultEvs, defaultIvs, gen12Dvs } from '@/domain/stats/calc';
import type { Team, TeamMember } from '@/domain/team/model';
import { invariant } from '@/lib/invariant';

export interface CreateTeamInput {
  readonly id: string;
  readonly name: string;
  readonly game: string;
  /** ISO timestamp. */
  readonly now: string;
}

/** A new, empty team. */
export function createTeam(input: CreateTeamInput): Team {
  return {
    id: input.id,
    name: input.name,
    game: input.game,
    members: [],
    createdAt: input.now,
    updatedAt: input.now,
  };
}

/** Default level for a new member: 100 in Gen 1/2 (the competitive norm), 50 elsewhere. */
export function defaultLevel(ctx: GameContext): number {
  return ctx.game.features.statSystem === 'gen12' ? 100 : 50;
}

/** The latest (up to four) distinct level-up moves learnt at or below `level`, newest first. */
function defaultMoves(pokemonId: number, level: number, ctx: GameContext): TeamMember['moves'] {
  const levelUp = learnsetFor(pokemonId, ctx)?.levelUp ?? [];
  const picked: number[] = [];
  for (const [moveId, learntAt] of levelUp.toReversed()) {
    if (picked.length === 4) break;
    if (learntAt <= level && !picked.includes(moveId) && ctx.data.moves.has(moveId)) {
      picked.push(moveId);
    }
  }
  return [picked[0] ?? null, picked[1] ?? null, picked[2] ?? null, picked[3] ?? null];
}

/**
 * A sensible default member: level 50 (100 in Gen 1/2), first ability, IV 31 (DV 15), EV 0
 * (252 in Gen 1/2, i.e. maximum stat experience), no nature/item/gender, the latest four
 * level-up moves learnt at or below the level (most recent first), tera type = primary type in
 * games with Tera.
 */
export function createMember(pokemonId: number, uid: string, ctx: GameContext): TeamMember {
  const entry = ctx.data.pokemon.get(pokemonId);
  invariant(entry, `createMember: unknown pokemon ${pokemonId}`);
  const resolved = resolvePokemon(entry, ctx.game);
  const level = defaultLevel(ctx);
  return {
    uid,
    pokemonId,
    nickname: null,
    level,
    gender: null,
    shiny: false,
    abilityId: resolved.abilities.primary ?? resolved.abilities.secondary,
    itemId: null,
    nature: null,
    evs: defaultEvs(ctx.game.features.statSystem),
    ivs: defaultIvs(ctx.game.features.statSystem),
    moves: defaultMoves(pokemonId, level, ctx),
    teraType: ctx.game.features.tera ? resolved.types[0] : null,
    battleFormId: null,
  };
}

/**
 * Brings a member's stored values in line with the game's stat system. Gen 1/2 (`gen12`) keeps
 * DVs: every value is clamped to 0–15, the Sp. Def DV is the shared Special DV (Sp. Atk), and the
 * HP DV is derived from the other DVs. Those derived fields are read-only in the editor, so this
 * runs wherever members enter a Gen 1/2 game (Showdown import, switching a team's game, saving a
 * shared team). Other systems are left untouched. Returns the same object when nothing changes.
 */
export function normalizeMemberForGame<M extends Pick<TeamMember, 'ivs'>>(
  member: M,
  ctx: { readonly game: Pick<Game, 'features'> },
): M {
  if (ctx.game.features.statSystem !== 'gen12') return member;
  const ivs = gen12Dvs(member.ivs);
  return ivs.every((value, i) => value === member.ivs[i]) ? member : { ...member, ivs };
}

import type { PokemonEntry } from '@/data/schema';
import type { GameContext } from '@/domain/context';
import { resolveMove, resolvePokemon } from '@/domain/game/resolve';
import { isInPool } from '@/domain/pool/availability';
import { learnableMoveIds } from '@/domain/pool/learnable';
import { STAT_LABEL_LIST } from '@/domain/stats/calc';
import { checkBattleForm } from '@/domain/team/battle-form';
import {
  MAX_DV,
  MAX_EV_PER_STAT,
  MAX_EV_TOTAL,
  MAX_IV,
  MAX_LEVEL,
  MAX_TEAM_SIZE,
  type Team,
  type TeamMember,
} from '@/domain/team/model';

export type IssueField =
  | 'pokemon'
  | 'level'
  | 'ability'
  | 'item'
  | 'nature'
  | 'evs'
  | 'ivs'
  | 'moves'
  | 'teraType'
  | 'battleForm'
  | 'team';

export interface Issue {
  readonly field: IssueField;
  /** Stable machine code, e.g. `ev-total-exceeded`, `move-not-learnable`. */
  readonly code: string;
  readonly message: string;
  readonly severity: 'error' | 'warning';
  /** Move slot / stat index the issue refers to, when applicable. */
  readonly index?: number;
  /** Set by `validateTeam` on member issues: the member the issue belongs to. */
  readonly memberUid?: string;
}

type Check = (member: TeamMember, entry: PokemonEntry, ctx: GameContext) => Issue[];

const error = (field: IssueField, code: string, message: string, index?: number): Issue =>
  index === undefined
    ? { field, code, message, severity: 'error' }
    : { field, code, message, severity: 'error', index };

const warning = (field: IssueField, code: string, message: string): Issue => ({
  field,
  code,
  message,
  severity: 'warning',
});

const checkPool: Check = (member, entry, ctx) =>
  isInPool(member.pokemonId, ctx)
    ? []
    : [
        error(
          'pokemon',
          'pokemon-not-in-pool',
          `${entry.displayName} isn't available in ${ctx.game.name}.`,
        ),
      ];

const checkLevel: Check = (member) =>
  Number.isInteger(member.level) && member.level >= 1 && member.level <= MAX_LEVEL
    ? []
    : [error('level', 'level-out-of-range', `Level must be between 1 and ${MAX_LEVEL}.`)];

const checkAbility: Check = (member, entry, ctx) => {
  if (member.abilityId === null) return [];
  if (!ctx.game.features.abilities) {
    return [error('ability', 'ability-unsupported', `${ctx.game.name} has no abilities.`)];
  }
  const { primary, secondary, hidden } = resolvePokemon(entry, ctx.game).abilities;
  if ([primary, secondary, hidden].includes(member.abilityId)) return [];
  const name = ctx.data.abilities.get(member.abilityId)?.name ?? 'that ability';
  return [
    error(
      'ability',
      'ability-not-available',
      `${entry.displayName} can't have ${name} in ${ctx.game.name}.`,
    ),
  ];
};

const checkItem: Check = (member, _entry, ctx) => {
  if (member.itemId === null) return [];
  if (!ctx.game.features.heldItems) {
    return [error('item', 'item-unsupported', `${ctx.game.name} has no held items.`)];
  }
  if (ctx.shard.items.includes(member.itemId)) return [];
  const name = ctx.data.items.get(member.itemId)?.name ?? 'That item';
  return [error('item', 'item-not-available', `${name} isn't available in ${ctx.game.name}.`)];
};

const checkNature: Check = (member, _entry, ctx) =>
  member.nature !== null && !ctx.game.features.natures
    ? [error('nature', 'nature-unsupported', `${ctx.game.name} has no natures.`)]
    : [];

const checkEvs: Check = (member, _entry, ctx) => {
  const system = ctx.game.features.statSystem;
  if (system === 'simplified') {
    return member.evs.some((ev) => ev !== 0)
      ? [warning('evs', 'evs-ignored', `EVs have no effect in ${ctx.game.name}.`)]
      : [];
  }
  const issues = member.evs.flatMap((ev, i) =>
    ev > MAX_EV_PER_STAT
      ? [
          error(
            'evs',
            'ev-per-stat-exceeded',
            `${STAT_LABEL_LIST[i] ?? 'Stat'} EVs can't exceed ${MAX_EV_PER_STAT}.`,
            i,
          ),
        ]
      : [],
  );
  const total = member.evs.reduce((sum, ev) => sum + ev, 0);
  if (system === 'modern' && total > MAX_EV_TOTAL) {
    issues.push(
      error('evs', 'ev-total-exceeded', `EVs total ${total}; the limit is ${MAX_EV_TOTAL}.`),
    );
  }
  return issues;
};

/** Stat indexes of the DVs a player sets in Gen 1/2: Atk, Def, Special (SpA slot), Speed. */
const GEN12_EDITABLE_DVS: ReadonlySet<number> = new Set([1, 2, 3, 5]);

const checkIvs: Check = (member, _entry, ctx) => {
  const system = ctx.game.features.statSystem;
  if (system === 'simplified') {
    return member.ivs.some((iv) => iv !== MAX_IV)
      ? [warning('ivs', 'ivs-ignored', `IVs have no effect in ${ctx.game.name}.`)]
      : [];
  }
  const gen12 = system === 'gen12';
  const [max, label] = gen12 ? [MAX_DV, 'DV'] : [MAX_IV, 'IV'];
  return member.ivs.flatMap((iv, i) =>
    // Gen 1/2 HP and Sp. Def DVs are derived (read-only in the editor), so only the editable
    // Atk, Def, Special and Speed DVs are checked; the stat formula derives the others.
    (!gen12 || GEN12_EDITABLE_DVS.has(i)) && iv > max
      ? [
          error(
            'ivs',
            'iv-out-of-range',
            `${STAT_LABEL_LIST[i] ?? 'Stat'} ${label} must be between 0 and ${max}.`,
            i,
          ),
        ]
      : [],
  );
};

const checkMoves: Check = (member, entry, ctx) => {
  const learnable = learnableMoveIds(member.pokemonId, ctx);
  const issues: Issue[] = [];
  const seen = new Set<number>();
  let damaging = 0;
  let known = 0;
  member.moves.forEach((moveId, slot) => {
    if (moveId === null) return;
    const move = ctx.data.moves.get(moveId);
    if (!move) {
      issues.push(error('moves', 'move-unknown', `Unknown move in slot ${slot + 1}.`, slot));
      return;
    }
    known += 1;
    if (resolveMove(move, ctx.game).category !== 'status') damaging += 1;
    if (seen.has(moveId)) {
      issues.push(
        error('moves', 'move-duplicate', `${move.name} is already in another slot.`, slot),
      );
    } else if (!learnable.has(moveId)) {
      issues.push(
        error(
          'moves',
          'move-not-learnable',
          `${entry.displayName} can't learn ${move.name} in ${ctx.game.name}.`,
          slot,
        ),
      );
    }
    seen.add(moveId);
  });
  const empty = member.moves.filter((m) => m === null).length;
  if (known > 0 && damaging === 0) {
    issues.push(
      warning('moves', 'no-damaging-moves', `${entry.displayName} has no damaging moves.`),
    );
  }
  if (empty > 0) {
    const slots = empty === 1 ? '1 empty move slot' : `${empty} empty move slots`;
    issues.push(warning('moves', 'empty-move-slots', `${entry.displayName} has ${slots}.`));
  }
  return issues;
};

const checkTera: Check = (member, _entry, ctx) =>
  member.teraType !== null && !ctx.game.features.tera
    ? [error('teraType', 'tera-unsupported', `${ctx.game.name} has no Terastallization.`)]
    : [];

const checkBattleFormField: Check = (member, entry, ctx) => {
  if (member.battleFormId === null) return [];
  const check = checkBattleForm(member, ctx);
  if (check.ok) return [];
  const formEntry = ctx.data.pokemon.get(member.battleFormId);
  const formName = formEntry?.displayName ?? 'That form';
  switch (check.problem) {
    case 'unknown':
      return [
        error(
          'battleForm',
          'battle-form-unknown',
          `${formName} isn't a battle form of ${entry.displayName}.`,
        ),
      ];
    case 'unsupported':
      return [
        error(
          'battleForm',
          'battle-form-unsupported',
          `${formName} isn't available in ${ctx.game.name}.`,
        ),
      ];
    case 'requires-item': {
      const item = ctx.data.items.get(check.itemId)?.name ?? 'its item';
      return [error('battleForm', 'battle-form-requires-item', `${formName} requires ${item}.`)];
    }
  }
};

const CHECKS: readonly Check[] = [
  checkPool,
  checkLevel,
  checkAbility,
  checkItem,
  checkNature,
  checkEvs,
  checkIvs,
  checkMoves,
  checkTera,
  checkBattleFormField,
];

/** Legality and sanity checks for one member in the game's context. */
export function validateMember(member: TeamMember, ctx: GameContext): Issue[] {
  const entry = ctx.data.pokemon.get(member.pokemonId);
  if (!entry || entry.battleOnly) {
    return [error('pokemon', 'pokemon-unknown', `Unknown Pokémon (#${member.pokemonId}).`)];
  }
  return CHECKS.flatMap((check) => check(member, entry, ctx));
}

/** Values held by more than one member, in first-seen order. */
function duplicates<T>(values: readonly T[]): T[] {
  const seen = new Set<T>();
  const repeated = new Set<T>();
  for (const value of values) {
    if (seen.has(value)) repeated.add(value);
    seen.add(value);
  }
  return [...repeated];
}

function teamIssues(team: Team, ctx: GameContext): Issue[] {
  const issues: Issue[] = [];
  if (team.members.length > MAX_TEAM_SIZE) {
    issues.push(
      error('team', 'team-too-large', `A team can have at most ${MAX_TEAM_SIZE} Pokémon.`),
    );
  }
  const entries = team.members.flatMap((m) => ctx.data.pokemon.get(m.pokemonId) ?? []);
  for (const speciesId of duplicates(entries.map((e) => e.speciesId))) {
    const name = entries.find((e) => e.speciesId === speciesId)?.name ?? 'A species';
    issues.push(
      warning('team', 'duplicate-species', `${name} appears more than once (Species Clause).`),
    );
  }
  if (ctx.game.generation >= 3) {
    const itemIds = team.members.flatMap((m) => (m.itemId === null ? [] : [m.itemId]));
    for (const itemId of duplicates(itemIds)) {
      const name = ctx.data.items.get(itemId)?.name ?? 'An item';
      issues.push(
        warning(
          'team',
          'duplicate-item',
          `${name} is held by more than one Pokémon (Item Clause).`,
        ),
      );
    }
  }
  return issues;
}

/**
 * Member issues (tagged with `memberUid`) followed by team-level ones: size, duplicate species
 * (warning) and duplicate items in Gen 3+ (warning).
 */
export function validateTeam(team: Team, ctx: GameContext): Issue[] {
  const memberIssues = team.members.flatMap((member) =>
    validateMember(member, ctx).map((issue) => ({ ...issue, memberUid: member.uid })),
  );
  return [...memberIssues, ...teamIssues(team, ctx)];
}

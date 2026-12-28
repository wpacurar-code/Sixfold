import type { BattleForm, Game, PokemonEntry } from '@/data/schema';
import type { GameContext } from '@/domain/context';
import type { TeamMember } from '@/domain/team/model';

/** True when the game supports this kind of transformation and the form already exists. */
export function isBattleFormSupported(form: BattleForm, game: Game): boolean {
  if (form.introducedOrder > game.order) return false;
  switch (form.kind) {
    case 'mega':
    case 'primal':
      return game.features.mega;
    case 'gmax':
      return game.features.dynamax;
    case 'battle':
      return true;
  }
}

/** Battle-only forms the Pokémon can use in this game. */
export function availableBattleForms(entry: PokemonEntry, game: Game): BattleForm[] {
  return entry.battleForms.filter((form) => isBattleFormSupported(form, game));
}

export type BattleFormCheck =
  | { readonly ok: true; readonly form: BattleForm; readonly entry: PokemonEntry }
  | { readonly ok: false; readonly problem: 'unknown' | 'unsupported' }
  | { readonly ok: false; readonly problem: 'requires-item'; readonly itemId: number };

/** Checks the member's `battleFormId` (callers handle `null` themselves). */
export function checkBattleForm(
  member: Pick<TeamMember, 'pokemonId' | 'battleFormId' | 'itemId'>,
  ctx: GameContext,
): BattleFormCheck {
  const base = ctx.data.pokemon.get(member.pokemonId);
  const form = base?.battleForms.find((f) => f.pokemonId === member.battleFormId);
  const entry = form && ctx.data.pokemon.get(form.pokemonId);
  if (!form || !entry) return { ok: false, problem: 'unknown' };
  if (!isBattleFormSupported(form, ctx.game)) return { ok: false, problem: 'unsupported' };
  // Let's Go has Megas but no held items: the stone stays in the bag.
  if (ctx.game.features.heldItems && form.itemId !== null && member.itemId !== form.itemId) {
    return { ok: false, problem: 'requires-item', itemId: form.itemId };
  }
  return { ok: true, form, entry };
}

/**
 * The Pokémon entry that battles: the member's battle form when it is set and legal, else the
 * member's own entry. `undefined` for unknown pokemon ids.
 */
export function battlingEntry(
  member: Pick<TeamMember, 'pokemonId' | 'battleFormId' | 'itemId'>,
  ctx: GameContext,
): PokemonEntry | undefined {
  if (member.battleFormId !== null) {
    const check = checkBattleForm(member, ctx);
    if (check.ok) return check.entry;
  }
  return ctx.data.pokemon.get(member.pokemonId);
}

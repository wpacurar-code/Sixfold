/**
 * games.json: one selectable game per base version group, DLC folded in as dex toggles, plus
 * the `national` pseudo-game.
 */
import type { Game, GameDex } from '../../../src/data/schema.ts';
import { ENGLISH } from '../config.ts';
import {
  DLC_VERSION_GROUPS,
  GAME_META,
  HIDDEN_VERSION_GROUPS,
  NATIONAL_META,
} from '../overrides/game-features.ts';
import type { Row, Tables } from '../tables.ts';
import { groupBy, must } from '../util.ts';

export const NATIONAL_SLUG = 'national';

/** A game plus the upstream ids needed to build its shard. */
export interface GameDef {
  readonly game: Game;
  /** Base version group followed by its DLC version groups; empty for national. */
  readonly versionGroupIds: readonly number[];
  /** Pokedexes in toggle order, aligned with `game.dexes`; empty for national. */
  readonly pokedexIds: readonly number[];
}

export interface GamesBuild {
  readonly defs: readonly GameDef[];
  /**
   * Maps a version group to the `order` of the game it belongs to (DLC → base game). Used for
   * every `introducedOrder` so that `introducedOrder <= game.order` means "available".
   */
  readonly gameOrderOf: (versionGroupId: number) => number;
}

type VersionGroup = Row<'version_groups'>;

const englishNames = <R extends { local_language_id: number }>(
  rows: readonly R[],
  id: (row: R) => number,
  name: (row: R) => string | null,
): Map<number, string> => {
  const names = new Map<number, string>();
  for (const row of rows) {
    const value = name(row);
    if (row.local_language_id === ENGLISH && value !== null) names.set(id(row), value);
  }
  return names;
};

function dexesFor(
  versionGroups: readonly VersionGroup[],
  t: Tables,
  dexNames: ReadonlyMap<number, string>,
): { dexes: GameDex[]; ids: number[] } {
  const dexById = new Map(t.pokedexes.map((dex) => [dex.id, dex]));
  const dlcNameOf = (vg: VersionGroup) => DLC_VERSION_GROUPS[vg.identifier]?.name ?? null;
  const found = new Map<number, string | null>();
  for (const vg of versionGroups) {
    for (const link of t.pokedex_version_groups) {
      if (link.version_group_id !== vg.id) continue;
      // A dex linked to both the base game and a DLC (e.g. Crown Tundra) is DLC content.
      const dlc = dlcNameOf(vg) ?? found.get(link.pokedex_id) ?? null;
      found.set(link.pokedex_id, dlc);
    }
  }
  const ids = [...found.keys()].sort(
    (a, b) => Number(found.get(a) !== null) - Number(found.get(b) !== null) || a - b,
  );
  const dexes = ids.map((id) => ({
    slug: must(dexById, id, 'pokedex').identifier,
    name: must(dexNames, id, 'pokedex name'),
    dlc: found.get(id) ?? null,
  }));
  return { dexes, ids };
}

export function buildGames(t: Tables): GamesBuild {
  const versionNames = englishNames(
    t.version_names,
    (r) => r.version_id,
    (r) => r.name,
  );
  const dexNames = englishNames(
    t.pokedex_prose,
    (r) => r.pokedex_id,
    (r) => r.name,
  );
  const versionsByGroup = groupBy(t.versions, (v) => v.version_group_id);
  const groupBySlug = new Map(t.version_groups.map((vg) => [vg.identifier, vg]));
  const baseGroups = t.version_groups
    .filter(
      (vg) =>
        !HIDDEN_VERSION_GROUPS.includes(vg.identifier) && !(vg.identifier in DLC_VERSION_GROUPS),
    )
    .sort((a, b) => a.order - b.order);

  const defs: GameDef[] = baseGroups.map((base) => {
    const meta = GAME_META[base.identifier];
    if (!meta) {
      throw new Error(
        `Version group "${base.identifier}" has no entry in overrides/game-features.ts`,
      );
    }
    const dlcGroups = Object.entries(DLC_VERSION_GROUPS)
      .filter(([, dlc]) => dlc.parent === base.identifier)
      .map(([slug]) => must(groupBySlug, slug, 'DLC version group'))
      .sort((a, b) => a.order - b.order);
    const groups = [base, ...dlcGroups];
    const { dexes, ids } = dexesFor(groups, t, dexNames);
    const versions = (versionsByGroup.get(base.id) ?? [])
      .sort((a, b) => a.id - b.id)
      .map((v) => ({ slug: v.identifier, name: must(versionNames, v.id, 'version name') }));
    return {
      game: {
        slug: base.identifier,
        kind: 'game',
        name: meta.name,
        shortName: meta.shortName,
        generation: base.generation_id,
        order: base.order,
        versions,
        dexes,
        features: meta.features,
        accent: meta.accent,
        limitedData: meta.limitedData,
      },
      versionGroupIds: groups.map((vg) => vg.id),
      pokedexIds: ids,
    };
  });

  const maxOrder = Math.max(...t.version_groups.map((vg) => vg.order));
  const maxGeneration = Math.max(...t.version_groups.map((vg) => vg.generation_id));
  defs.push({
    game: {
      slug: NATIONAL_SLUG,
      kind: 'national',
      name: NATIONAL_META.name,
      shortName: NATIONAL_META.shortName,
      generation: maxGeneration,
      order: maxOrder + 1,
      versions: [],
      dexes: [{ slug: NATIONAL_SLUG, name: 'National', dlc: null }],
      features: NATIONAL_META.features,
      accent: NATIONAL_META.accent,
      limitedData: false,
    },
    versionGroupIds: [],
    pokedexIds: [],
  });

  const orderById = new Map(t.version_groups.map((vg) => [vg.id, vg.order]));
  const gameOrderById = new Map<number, number>();
  for (const def of defs) {
    for (const id of def.versionGroupIds) gameOrderById.set(id, def.game.order);
  }
  const gameOrderOf = (id: number): number =>
    gameOrderById.get(id) ?? must(orderById, id, 'version group');

  return { defs, gameOrderOf };
}

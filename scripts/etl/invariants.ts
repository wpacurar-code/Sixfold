/**
 * Snapshot invariants over the full dataset: referential integrity plus known facts that catch
 * semantic regressions (wrong joins, inverted `*_past` semantics, broken pool rules). Run by
 * the ETL before writing and by `data:validate` against the committed files.
 */
import type { GameShard, PokemonEntry } from '../../src/data/schema.ts';
import type { Dataset } from './dataset.ts';
import { PRE_EVOLUTION_FORMS } from './overrides/evolutions.ts';

export type DataBundle = Omit<Dataset, 'warnings'>;

type Check = (data: DataBundle, failures: string[]) => void;

const shardOf = (data: DataBundle, game: string): GameShard | undefined =>
  data.shards.find((s) => s.game === game);

function poolSpecies(data: DataBundle, shard: GameShard): Set<number> {
  const speciesById = new Map(data.pokemon.pokemon.map((p) => [p.id, p.speciesId]));
  return new Set(shard.pool.map((e) => speciesById.get(e.id) ?? -1));
}

function expectEqual(failures: string[], label: string, actual: unknown, expected: unknown): void {
  if (actual !== expected) {
    failures.push(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

/** Known counts (verified against upstream on 2026-12-10). */
const countChecks: Check = (data, failures) => {
  const sv = shardOf(data, 'scarlet-violet');
  const swsh = shardOf(data, 'sword-shield');
  const rb = shardOf(data, 'red-blue');
  const national = shardOf(data, 'national');
  if (!sv || !swsh || !rb || !national) {
    failures.push('missing one of the scarlet-violet, sword-shield, red-blue, national shards');
    return;
  }
  const speciesWithDex = (shard: GameShard, dex: string) => {
    const speciesById = new Map(data.pokemon.pokemon.map((p) => [p.id, p.speciesId]));
    return new Set(shard.pool.filter((e) => dex in e.dex).map((e) => speciesById.get(e.id))).size;
  };
  expectEqual(failures, 'Paldea dex species', speciesWithDex(sv, 'paldea'), 400);
  expectEqual(failures, 'Galar dex species', speciesWithDex(swsh, 'galar'), 400);
  expectEqual(failures, 'National pool species', poolSpecies(data, national).size, 1025);
  expectEqual(failures, 'Red/Blue pool species', poolSpecies(data, rb).size, 151);
  expectEqual(failures, 'Scarlet/Violet pool species', poolSpecies(data, sv).size, 733);
  const dexCount = (slug: string) => data.games.games.find((g) => g.slug === slug)?.dexes.length;
  expectEqual(failures, 'Scarlet/Violet dex toggles', dexCount('scarlet-violet'), 3);
  expectEqual(failures, 'Sword/Shield dex toggles', dexCount('sword-shield'), 3);
  expectEqual(failures, 'Legends: Z-A dex toggles', dexCount('legends-za'), 2);
};

const factChecks: Check = (data, failures) => {
  const bySlug = new Map(data.pokemon.pokemon.map((p) => [p.slug, p]));
  const raichuAlola = bySlug.get('raichu-alola');
  const inPool = (game: string, entry: PokemonEntry | undefined) =>
    entry !== undefined && (shardOf(data, game)?.pool.some((e) => e.id === entry.id) ?? false);
  if (!inPool('sun-moon', raichuAlola)) failures.push('Alolan Raichu missing from Sun & Moon');
  if (!inPool('sword-shield', raichuAlola))
    failures.push('Alolan Raichu missing from Sword & Shield');
  if (inPool('brilliant-diamond-shining-pearl', raichuAlola)) {
    failures.push('Alolan Raichu must not be in BDSP');
  }

  const clefairy = bySlug.get('clefairy');
  const gen5 = clefairy?.pastTypes.find((p) => p.untilGen === 5);
  if (gen5?.types.join('/') !== 'normal') failures.push('Clefairy must be Normal through Gen V');

  const pastCell = (attacker: string, defender: string) =>
    data.typeChart.past.find(
      (p) => p.untilGen === 1 && p.attacker === attacker && p.defender === defender,
    )?.factor;
  expectEqual(failures, 'Gen I Ghost → Psychic', pastCell('ghost', 'psychic'), 0);
  expectEqual(failures, 'Gen I Bug → Poison', pastCell('bug', 'poison'), 2);

  const itemSlug = new Map(data.items.items.map((i) => [i.id, i.slug]));
  const charizard = bySlug.get('charizard');
  const megaItems = new Map(
    (charizard?.battleForms ?? []).map((f) => [
      data.pokemon.pokemon.find((p) => p.id === f.pokemonId)?.slug,
      f.itemId === null ? null : itemSlug.get(f.itemId),
    ]),
  );
  expectEqual(
    failures,
    'Mega Charizard X stone',
    megaItems.get('charizard-mega-x'),
    'charizardite-x',
  );
  expectEqual(
    failures,
    'Mega Charizard Y stone',
    megaItems.get('charizard-mega-y'),
    'charizardite-y',
  );
};

const referenceChecks: Check = (data, failures) => {
  const pokemon = new Map(data.pokemon.pokemon.map((p) => [p.id, p]));
  const moves = new Set(data.moves.moves.map((m) => m.id));
  const abilities = new Set(data.abilities.abilities.map((a) => a.id));
  const items = new Set(data.items.items.map((i) => i.id));

  for (const p of data.pokemon.pokemon) {
    const slots = [p.abilities, ...p.pastAbilities.map((past) => past.abilities)];
    for (const id of slots.flatMap((s) => [s.primary, s.secondary, s.hidden])) {
      if (id !== null && !abilities.has(id))
        failures.push(`${p.slug}: unknown ability ${String(id)}`);
    }
    for (const form of p.battleForms) {
      if (!pokemon.get(form.pokemonId)?.battleOnly) {
        failures.push(`${p.slug}: battle form ${String(form.pokemonId)} is not battle-only`);
      }
      if (form.itemId !== null && !items.has(form.itemId)) {
        failures.push(`${p.slug}: unknown battle form item ${String(form.itemId)}`);
      }
    }
  }

  const showdownNames = new Map<string, string>();
  for (const p of data.pokemon.pokemon) {
    const id = p.showdownName.toLowerCase().replace(/[^a-z0-9]/g, '');
    const clash = showdownNames.get(id);
    if (clash !== undefined)
      failures.push(`showdown name ${p.showdownName}: ${clash} and ${p.slug}`);
    showdownNames.set(id, p.slug);
  }

  const gameSlugs = new Set(data.games.games.map((g) => g.slug));
  for (const shard of data.shards) {
    if (!gameSlugs.has(shard.game)) failures.push(`shard ${shard.game} has no game`);
    const poolIds = new Set(shard.pool.map((e) => e.id));
    for (const id of poolIds) {
      const entry = pokemon.get(id);
      if (!entry) failures.push(`${shard.game}: unknown pool Pokémon ${String(id)}`);
      else if (entry.battleOnly) failures.push(`${shard.game}: battle-only ${entry.slug} in pool`);
      if (!(String(id) in shard.learnsets))
        failures.push(`${shard.game}: no learnset for ${String(id)}`);
    }
    for (const [id, learnset] of Object.entries(shard.learnsets)) {
      if (!poolIds.has(Number(id))) failures.push(`${shard.game}: learnset ${id} not in pool`);
      const moveIds = [
        ...learnset.levelUp.map(([move]) => move),
        ...learnset.machine,
        ...learnset.egg,
        ...learnset.tutor,
        ...learnset.other,
      ];
      const unknown = moveIds.filter((move) => !moves.has(move));
      if (unknown.length > 0) failures.push(`${shard.game}: unknown moves ${unknown.join(',')}`);
    }
    const unknownItems = shard.items.filter((item) => !items.has(item));
    if (unknownItems.length > 0)
      failures.push(`${shard.game}: unknown items ${unknownItems.join(',')}`);
  }
  for (const slug of gameSlugs) {
    if (!shardOf(data, slug)) failures.push(`game ${slug} has no shard`);
  }
};

/**
 * `evolvesFromPokemonId` names a team-eligible form of the `evolvesFrom` species, and is only
 * `null` for Pokémon that do not evolve or are curated as not obtainable by evolution.
 */
const evolutionChecks: Check = (data, failures) => {
  const pokemon = new Map(data.pokemon.pokemon.map((p) => [p.id, p]));
  for (const p of data.pokemon.pokemon) {
    const preId = p.evolvesFromPokemonId ?? null;
    if (preId === null) {
      if (p.evolvesFrom !== null && PRE_EVOLUTION_FORMS[p.slug] !== null) {
        failures.push(`${p.slug}: evolves from species ${String(p.evolvesFrom)} but has no form`);
      }
      continue;
    }
    const pre = pokemon.get(preId);
    if (!pre || pre.battleOnly || pre.speciesId !== p.evolvesFrom) {
      failures.push(`${p.slug}: pre-evolution ${String(preId)} is not a form of its species`);
    }
  }
};

const CHECKS: readonly Check[] = [countChecks, factChecks, referenceChecks, evolutionChecks];

/** Returns a list of human-readable failures (empty when every invariant holds). */
export function checkInvariants(data: DataBundle): string[] {
  const failures: string[] = [];
  for (const check of CHECKS) check(data, failures);
  return failures;
}

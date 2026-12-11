/**
 * End-to-end run of parse → transform → validate → emit over the mini fixture world in
 * `__fixtures__/mini` (a handful of species across Red/Blue, Colosseum, Sun/Moon, Sword/Shield
 * with DLC, Scarlet/Violet with DLC).
 */
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ManifestSchema, type GameShard, type PokemonEntry } from '../../../src/data/schema.ts';
import type { SourceLock } from '../config.ts';
import { buildDataset, type Dataset } from '../dataset.ts';
import { emitDataset, planEmit } from '../emit.ts';
import { formatReport } from '../report.ts';
import { loadTables } from '../tables.ts';
import { loadCommittedData } from '../validate.ts';

const MINI = path.join(import.meta.dirname, '..', '__fixtures__', 'mini');
const LOCK: SourceLock = {
  repo: 'PokeAPI/pokeapi',
  sha: '0123456789abcdef0123456789abcdef01234567',
  committedAt: '2026-01-01T00:00:00Z',
};

let data: Dataset;
beforeAll(async () => {
  data = buildDataset(await loadTables(MINI));
});

const shard = (game: string): GameShard => {
  const found = data.shards.find((s) => s.game === game);
  if (!found) throw new Error(`no shard ${game}`);
  return found;
};
const pokemon = (slug: string): PokemonEntry => {
  const found = data.pokemon.pokemon.find((p) => p.slug === slug);
  if (!found) throw new Error(`no pokemon ${slug}`);
  return found;
};
const poolSlugs = (game: string) =>
  shard(game).pool.map((e) => data.pokemon.pokemon.find((p) => p.id === e.id)?.slug);

describe('games', () => {
  it('lists base games by order, hides Japanese originals and ends with national', () => {
    expect(data.games.games.map((g) => g.slug)).toEqual([
      'red-blue',
      'colosseum',
      'sun-moon',
      'sword-shield',
      'scarlet-violet',
      'national',
    ]);
    expect(data.games.games.at(-1)).toMatchObject({ kind: 'national', order: 30, generation: 9 });
  });

  it('folds DLC dexes into their base game as toggles', () => {
    const sv = data.games.games.find((g) => g.slug === 'scarlet-violet');
    expect(sv?.dexes).toEqual([
      { slug: 'paldea', name: 'Paldea', dlc: null },
      { slug: 'kitakami', name: 'Kitakami', dlc: 'The Teal Mask' },
      { slug: 'blueberry', name: 'Blueberry', dlc: 'The Indigo Disk' },
    ]);
    const swsh = data.games.games.find((g) => g.slug === 'sword-shield');
    expect(swsh?.dexes.map((d) => d.dlc)).toEqual([null, 'The Isle of Armor', 'The Crown Tundra']);
    expect(swsh?.versions).toEqual([
      { slug: 'sword', name: 'Sword' },
      { slug: 'shield', name: 'Shield' },
    ]);
  });

  it('gives Colosseum no dex', () => {
    expect(data.games.games.find((g) => g.slug === 'colosseum')?.dexes).toEqual([]);
  });
});

describe('pools', () => {
  it('uses the dex for gen 1', () => {
    expect(shard('red-blue').pool.map((e) => e.dex)).toEqual([
      { kanto: 6 },
      { kanto: 20 },
      { kanto: 25 },
      { kanto: 26 },
      { kanto: 35 },
    ]);
  });

  it('uses learnset presence alone without a dex (Colosseum)', () => {
    expect(shard('colosseum').pool).toEqual([{ id: 25, dex: {} }]);
  });

  it('includes regional forms only where they have learnsets', () => {
    expect(poolSlugs('sun-moon')).toEqual(['pikachu', 'raichu', 'raichu-alola']);
    expect(poolSlugs('red-blue')).not.toContain('raichu-alola');
  });

  it('adds DLC dex species and keeps default forms listed in a dex without learnsets', () => {
    expect(poolSlugs('sword-shield')).toEqual([
      'pikachu',
      'raichu',
      'raichu-alola',
      'charizard',
      'kyogre',
    ]);
    expect(shard('sword-shield').learnsets['382']).toEqual({
      levelUp: [],
      machine: [],
      egg: [],
      tutor: [],
      other: [],
    });
  });

  it('marks learnset-only species as transfer-only and sorts them last', () => {
    expect(shard('scarlet-violet').pool).toEqual([
      { id: 25, dex: { paldea: 74 } },
      { id: 1017, dex: { kitakami: 200 } },
      { id: 10273, dex: { kitakami: 200 } },
      // Dex number 0 is valid (cf. Victini #000 in Unova).
      { id: 35, dex: { blueberry: 0 } },
      { id: 10100, dex: {} },
    ]);
  });

  it('treats DLC-introduced forms as available in the base game', () => {
    expect(pokemon('ogerpon-wellspring-mask').introducedOrder).toBe(27);
  });

  it('covers every pokemon in national mode with its newest learnset', () => {
    const national = shard('national');
    expect(national.pool.map((e) => e.id)).toEqual([6, 20, 25, 26, 10100, 35, 382, 1017, 10273]);
    expect(national.pool[0]?.dex).toEqual({ national: 6 });
    expect(national.learnsets['6']?.machine).toEqual([53]);
  });

  it('never includes battle-only or unobtainable forms', () => {
    const slugs = data.shards.flatMap((s) => poolSlugs(s.game));
    expect(slugs).not.toContain('charizard-mega-x');
    expect(data.pokemon.pokemon.map((p) => p.slug)).not.toContain('raticate-totem-alola');
  });

  it('records learnset and ability warnings', () => {
    expect(data.warnings).toEqual(
      expect.arrayContaining([
        { code: 'learnset-missing', scope: 'sword-shield', subject: 'kyogre' },
        { code: 'abilities-inherited', scope: 'pokemon', subject: 'charizard-mega-y' },
      ]),
    );
  });
});

describe('pokemon', () => {
  it('attaches battle forms with their items to the base', () => {
    const items = new Map(data.items.items.map((i) => [i.id, i.slug]));
    const forms = pokemon('charizard').battleForms.map((f) => [
      f.pokemonId,
      f.kind,
      items.get(f.itemId ?? 0),
    ]);
    expect(forms).toEqual([
      [10034, 'mega', 'charizardite-x'],
      [10035, 'mega', 'charizardite-y'],
    ]);
    expect(pokemon('kyogre').battleForms[0]?.itemId).toBe(468);
    expect(pokemon('charizard-mega-x')).toMatchObject({
      baseFormId: 6,
      battleOnly: true,
      formKind: 'mega',
    });
  });

  it('inherits abilities for battle forms without ability rows', () => {
    expect(pokemon('charizard-mega-y').abilities).toEqual(pokemon('charizard').abilities);
  });

  it('records past types, stats and abilities', () => {
    expect(pokemon('clefairy').pastTypes).toEqual([{ untilGen: 5, types: ['normal'] }]);
    expect(pokemon('charizard').pastStats).toEqual([
      { untilGen: 1, stats: [78, 84, 78, 85, 85, 100] },
    ]);
    expect(pokemon('pikachu').pastAbilities).toEqual([
      { untilGen: 3, abilities: { primary: 9, secondary: 31, hidden: null } },
      { untilGen: 4, abilities: { primary: 9, secondary: null, hidden: null } },
    ]);
  });

  it('names forms for display and for Showdown', () => {
    expect(pokemon('raichu-alola')).toMatchObject({
      name: 'Raichu',
      displayName: 'Alolan Raichu',
      formName: 'Alolan Form',
      showdownName: 'Raichu-Alola',
      formKind: 'regional',
    });
    expect(pokemon('ogerpon-wellspring-mask').displayName).toBe('Ogerpon (Wellspring Mask)');
    expect(pokemon('raichu')).toMatchObject({ evolvesFrom: 25, evolvesTo: [], color: 'yellow' });
    expect(pokemon('pikachu').evolvesTo).toEqual([26]);
  });

  it('links every evolution to its exact pre-evolution form', () => {
    expect(pokemon('raichu').evolvesFromPokemonId).toBe(25);
    expect(pokemon('raichu-alola').evolvesFromPokemonId).toBe(25);
    expect(pokemon('pikachu').evolvesFromPokemonId).toBeNull();
    // Rattata is not in the mini fixture: no form to point at.
    expect(pokemon('raticate').evolvesFromPokemonId).toBeNull();
  });
});

describe('moves, items, type chart, text', () => {
  it('drops shadow moves and normalises slugs, prose and zero power', () => {
    const moves = new Map(data.moves.moves.map((m) => [m.slug, m]));
    expect(moves.has('shadow-rush')).toBe(false);
    expect(moves.get('breakneck-blitz-physical')).toBeDefined();
    expect(moves.get('power-shift')?.power).toBeNull();
    expect(moves.get('flamethrower')?.shortEffect).toBe('Has a 10% chance to burn the target.');
    expect(moves.get('quick-attack')?.shortEffect).toBe(
      'Inflicts regular damage with Priority +1.',
    );
    expect(moves.get('curse')?.past).toEqual([]);
  });

  it('keeps held-item categories, dedupes slugs and resolves form items', () => {
    const items = new Map(data.items.items.map((i) => [i.slug, i]));
    expect(items.has('master-ball')).toBe(false);
    expect(data.items.items.filter((i) => i.slug === 'roseli-berry').map((i) => i.id)).toEqual([
      723,
    ]);
    expect(items.get('normalium-z')?.category).toBe('z-crystal');
    expect(items.get('blue-orb')).toMatchObject({
      category: 'species',
      formFor: 10077,
      sinceGen: 7,
    });
    expect(items.get('charizardite-y')?.shortEffect).toBe(
      'Held: Allows Charizard to Mega Evolve into Mega Charizard Y.',
    );
  });

  it('filters items by game features and generation', () => {
    const slugsFor = (game: string) => {
      const bySlug = new Map(data.items.items.map((i) => [i.id, i.slug]));
      return shard(game).items.map((id) => bySlug.get(id));
    };
    expect(slugsFor('red-blue')).toEqual([]);
    expect(slugsFor('colosseum')).toEqual(['choice-band', 'leftovers']);
    expect(slugsFor('sun-moon')).toEqual([
      'choice-band',
      'leftovers',
      'blue-orb',
      'charizardite-x',
      'charizardite-y',
      'roseli-berry',
      'normalium-z',
    ]);
    expect(slugsFor('sword-shield')).toEqual(['choice-band', 'leftovers', 'roseli-berry']);
    expect(slugsFor('national')).toContain('fire-gem');
  });

  it('builds the type chart with all attackers and historical overrides', () => {
    expect(Object.keys(data.typeChart.current)).toHaveLength(18);
    expect(data.typeChart.current.normal).toEqual({ rock: 0.5, ghost: 0 });
    expect(data.typeChart.current.fire).toEqual({ grass: 2 });
    expect(data.typeChart.past).toEqual([
      { untilGen: 1, attacker: 'bug', defender: 'poison', factor: 2 },
      { untilGen: 1, attacker: 'ghost', defender: 'psychic', factor: 0 },
      { untilGen: 5, attacker: 'ghost', defender: 'steel', factor: 0.5 },
    ]);
    expect(data.typeChart.types.find((t) => t.slug === 'fairy')?.generation).toBe(6);
  });

  it('picks the latest English flavor text and normalises it', () => {
    expect(data.speciesText.species['25']).toEqual({
      genus: 'Mouse Pokémon',
      flavorText: 'Scarlet entry.',
    });
    expect(data.speciesText.species['6']?.flavorText).toBe(
      'Spits fire that is hot enough to melt boulders.',
    );
    expect(data.speciesText.species['20']?.flavorText).toBe('');
  });
});

describe('emit', () => {
  let out: string;
  beforeAll(async () => {
    out = await mkdtemp(path.join(tmpdir(), 'sixfold-etl-'));
  });
  afterAll(async () => {
    await rm(out, { recursive: true, force: true });
  });

  it('is deterministic', () => {
    expect(planEmit(data, LOCK)).toEqual(planEmit(data, LOCK));
  });

  it('writes hashed files and the manifest, removes stale files and round-trips', async () => {
    await writeFile(path.join(out, 'pokemon.deadbeef.json'), '{}');
    const result = await emitDataset(data, out, LOCK);
    expect(result.removed).toEqual(['pokemon.deadbeef.json']);

    const manifest = ManifestSchema.parse(
      JSON.parse(await readFile(path.join(out, 'manifest.json'), 'utf8')),
    );
    expect(manifest.source).toEqual(LOCK);
    expect(manifest.files.pokemon).toMatch(/^pokemon\.[0-9a-f]{8}\.json$/);
    expect(Object.keys(manifest.shards)).toEqual(data.games.games.map((g) => g.slug));
    expect(await readdir(path.join(out, 'vg'))).toHaveLength(data.shards.length);

    const loaded = await loadCommittedData(out);
    expect(loaded.bundle.pokemon).toEqual(data.pokemon);
    expect(loaded.bundle.shards).toEqual(data.shards);

    const again = await emitDataset(data, out, LOCK);
    expect(again.removed).toEqual([]);
    expect(again.manifestContent).toBe(result.manifestContent);
  });

  it('formats a report', () => {
    const report = formatReport(data, planEmit(data, LOCK).files, ['old.json']);
    expect(report).toContain('scarlet-violet');
    expect(report).toContain('removed stale files: old.json');
    expect(report).toContain('sword-shield: has no learnset');
  });
});

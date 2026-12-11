import { beforeAll, describe, expect, it } from 'vitest';

import { OUTPUT_DIR } from '../config.ts';
import { checkInvariants, type DataBundle } from '../invariants.ts';
import { summarizeWarnings } from '../report.ts';
import { loadCommittedData } from '../validate.ts';

let bundle: DataBundle;
beforeAll(async () => {
  ({ bundle } = await loadCommittedData(OUTPUT_DIR));
});

type Mutable<T> = { -readonly [K in keyof T]: T[K] extends readonly (infer U)[] ? U[] : T[K] };

/** Deep copy so each test can corrupt its own bundle. */
const corrupt = (mutate: (b: Mutable<DataBundle>) => void): string[] => {
  const copy = structuredClone(bundle) as Mutable<DataBundle>;
  mutate(copy);
  return checkInvariants(copy);
};

describe('checkInvariants', () => {
  it('detects a pool entry without a learnset', () => {
    const failures = corrupt((b) => {
      const sv = b.shards.find((s) => s.game === 'scarlet-violet');
      if (sv) sv.learnsets = {};
    });
    expect(failures.some((f) => f.includes('no learnset for'))).toBe(true);
  });

  it('detects dangling move, item and ability references', () => {
    const failures = corrupt((b) => {
      const rb = b.shards.find((s) => s.game === 'red-blue');
      const first = rb ? Object.values(rb.learnsets)[0] : undefined;
      first?.machine.push(99999);
      b.shards.find((s) => s.game === 'scarlet-violet')?.items.push(99999);
      const bulbasaur = b.pokemon.pokemon[0];
      if (bulbasaur) bulbasaur.abilities.primary = 99999;
    });
    expect(failures).toEqual(
      expect.arrayContaining([
        'red-blue: unknown moves 99999',
        'scarlet-violet: unknown items 99999',
        'bulbasaur: unknown ability 99999',
      ]),
    );
  });

  it('detects semantic regressions in history and pools', () => {
    const failures = corrupt((b) => {
      const clefairy = b.pokemon.pokemon.find((p) => p.slug === 'clefairy');
      if (clefairy) clefairy.pastTypes = [];
      b.typeChart.past = [];
      b.shards = b.shards.filter((s) => s.game !== 'national');
    });
    expect(failures).toEqual(
      expect.arrayContaining([
        'Clefairy must be Normal through Gen V',
        'Gen I Ghost → Psychic: expected 0, got undefined',
        'game national has no shard',
      ]),
    );
  });

  it('detects duplicate Showdown names', () => {
    const failures = corrupt((b) => {
      const [first, second] = b.pokemon.pokemon;
      if (first && second) second.showdownName = first.showdownName;
    });
    expect(failures.some((f) => f.startsWith('showdown name'))).toBe(true);
  });

  it('detects pre-evolution forms of the wrong species or missing ones', () => {
    const failures = corrupt((b) => {
      const clodsire = b.pokemon.pokemon.find((p) => p.slug === 'clodsire');
      const raichu = b.pokemon.pokemon.find((p) => p.slug === 'raichu');
      if (clodsire) clodsire.evolvesFromPokemonId = 1;
      if (raichu) raichu.evolvesFromPokemonId = null;
    });
    expect(failures).toEqual(
      expect.arrayContaining([
        'clodsire: pre-evolution 1 is not a form of its species',
        'raichu: evolves from species 25 but has no form',
      ]),
    );
  });
});

describe('summarizeWarnings', () => {
  it('groups by scope and code and elides long subject lists', () => {
    const lines = summarizeWarnings([
      ...Array.from({ length: 10 }, (_, i) => ({
        code: 'learnset-missing' as const,
        scope: 'champions',
        subject: `mon-${String(i)}`,
      })),
      { code: 'stone-unresolved', scope: 'pokemon', subject: 'rayquaza-mega' },
    ]);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatch(/^ {2}10 × champions: has no learnset .*mon-7, … \+2\)$/);
    expect(lines[1]).toContain('rayquaza-mega');
  });
});

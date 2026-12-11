import { describe, expect, it } from 'vitest';

import type { Row } from '../tables.ts';
import {
  classifyForm,
  findBattleFormBase,
  findPreEvolutionForm,
  formTokens,
  pickFormRow,
  resolveMegaStone,
  withoutDefaultTokens,
} from '../transform/forms.ts';
import { showdownName } from '../transform/showdown.ts';

const form = (
  slug: string,
  speciesSlug: string,
  flags: Partial<Parameters<typeof classifyForm>[0]> = {},
) =>
  classifyForm({ slug, speciesSlug, isDefault: false, battleOnly: false, isMega: false, ...flags });

describe('formTokens', () => {
  it('splits the form part off the species prefix', () => {
    expect(formTokens('charizard-mega-x', 'charizard')).toEqual(['mega', 'x']);
    expect(formTokens('mr-mime-galar', 'mr-mime')).toEqual(['galar']);
    expect(formTokens('pikachu', 'pikachu')).toEqual([]);
  });

  it('rejects identifiers that do not start with their species', () => {
    expect(() => formTokens('raichu-alola', 'pikachu')).toThrow(/does not start/);
  });
});

describe('withoutDefaultTokens', () => {
  it('removes the default-form run only when contiguous', () => {
    expect(withoutDefaultTokens(['galar', 'standard'], ['standard'])).toEqual(['galar']);
    expect(withoutDefaultTokens(['single', 'strike', 'gmax'], ['single', 'strike'])).toEqual([
      'gmax',
    ]);
    expect(withoutDefaultTokens(['rapid', 'strike'], ['single', 'strike'])).toEqual([
      'rapid',
      'strike',
    ]);
    expect(withoutDefaultTokens(['female'], [])).toEqual(['female']);
  });
});

describe('classifyForm', () => {
  it('classifies megas, primals, gmax and other battle-only forms', () => {
    expect(form('charizard-mega-x', 'charizard', { battleOnly: true, isMega: true })).toBe('mega');
    expect(form('kyogre-primal', 'kyogre', { battleOnly: true })).toBe('primal');
    expect(form('charizard-gmax', 'charizard', { battleOnly: true })).toBe('gmax');
    expect(form('darmanitan-zen', 'darmanitan', { battleOnly: true })).toBe('battle');
  });

  it('classifies defaults, regional variants and alternate forms', () => {
    expect(form('raichu', 'raichu', { isDefault: true })).toBe('default');
    expect(form('raichu-alola', 'raichu')).toBe('regional');
    expect(form('tauros-paldea-combat-breed', 'tauros')).toBe('regional');
    expect(form('rotom-wash', 'rotom')).toBe('alternate');
    expect(form('pikachu-alola-cap', 'pikachu')).toBe('alternate');
  });
});

describe('pickFormRow', () => {
  const row = (id: number, isDefault: boolean, formOrder: number): Row<'pokemon_forms'> => ({
    id,
    identifier: `form-${String(id)}`,
    pokemon_id: 1,
    introduced_in_version_group_id: 1,
    is_default: isDefault,
    is_battle_only: false,
    is_mega: false,
    form_order: formOrder,
  });

  it('prefers the default form row over cosmetic rows', () => {
    expect(pickFormRow([row(2, false, 1), row(1, true, 2)])?.id).toBe(1);
  });

  it('falls back to the first row by form_order when none is default', () => {
    expect(pickFormRow([row(3, false, 5), row(4, false, 2)])?.id).toBe(4);
    expect(pickFormRow([])).toBeNull();
  });
});

describe('findBattleFormBase', () => {
  const ref = (id: number, slug: string, isDefault = false) => ({ id, slug, isDefault });

  it('matches the regional base of a regional battle form', () => {
    const candidates = [
      ref(555, 'darmanitan-standard', true),
      ref(10177, 'darmanitan-galar-standard'),
    ];
    expect(findBattleFormBase('darmanitan-galar-zen', 'darmanitan', candidates)?.id).toBe(10177);
    expect(findBattleFormBase('darmanitan-zen', 'darmanitan', candidates)?.id).toBe(555);
  });

  it('matches alternate bases and falls back to the default', () => {
    const urshifu = [ref(892, 'urshifu-single-strike', true), ref(10191, 'urshifu-rapid-strike')];
    expect(findBattleFormBase('urshifu-rapid-strike-gmax', 'urshifu', urshifu)?.id).toBe(10191);
    expect(findBattleFormBase('urshifu-single-strike-gmax', 'urshifu', urshifu)?.id).toBe(892);
    const meowstic = [ref(678, 'meowstic-male', true), ref(10025, 'meowstic-female')];
    expect(findBattleFormBase('meowstic-female-mega', 'meowstic', meowstic)?.id).toBe(10025);
    expect(findBattleFormBase('meowstic-male-mega', 'meowstic', meowstic)?.id).toBe(678);
  });

  it('returns null without candidates', () => {
    expect(findBattleFormBase('missingno-mega', 'missingno', [])).toBeNull();
  });
});

describe('resolveMegaStone', () => {
  const stones = [
    'venusaurite',
    'charizardite-x',
    'charizardite-y',
    'blastoisinite',
    'latiasite',
    'latiosite',
    'starminite',
    'staraptite',
    'garchompite',
    'garchompite-z',
    'dragoninite',
    'dragalgite',
    'meowsticite',
    'tatsugirinite',
    'glimmoranite',
  ].map((slug, i) => ({ id: i + 1, slug }));
  const resolve = (mega: string, species: string) =>
    stones.find((s) => s.id === resolveMegaStone(mega, species, stones))?.slug ?? null;

  it('resolves exact and irregular stone names', () => {
    expect(resolve('venusaur-mega', 'venusaur')).toBe('venusaurite');
    expect(resolve('blastoise-mega', 'blastoise')).toBe('blastoisinite');
    expect(resolve('glimmora-mega', 'glimmora')).toBe('glimmoranite');
  });

  it('matches the X/Y/Z variant', () => {
    expect(resolve('charizard-mega-x', 'charizard')).toBe('charizardite-x');
    expect(resolve('charizard-mega-y', 'charizard')).toBe('charizardite-y');
    expect(resolve('garchomp-mega', 'garchomp')).toBe('garchompite');
    expect(resolve('garchomp-mega-z', 'garchomp')).toBe('garchompite-z');
  });

  it('prefers the longest shared prefix between similar names', () => {
    expect(resolve('latios-mega', 'latios')).toBe('latiosite');
    expect(resolve('latias-mega', 'latias')).toBe('latiasite');
    expect(resolve('starmie-mega', 'starmie')).toBe('starminite');
    expect(resolve('staraptor-mega', 'staraptor')).toBe('staraptite');
    expect(resolve('dragonite-mega', 'dragonite')).toBe('dragoninite');
  });

  it('shares one stone between form variants', () => {
    expect(resolve('meowstic-female-mega', 'meowstic')).toBe('meowsticite');
    expect(resolve('tatsugiri-droopy-mega', 'tatsugiri')).toBe('tatsugirinite');
  });

  it('returns null when nothing matches or the match is ambiguous', () => {
    expect(resolve('rayquaza-mega', 'rayquaza')).toBeNull();
    const twins = [
      { id: 1, slug: 'abcdite' },
      { id: 2, slug: 'abcdite' },
    ];
    expect(resolveMegaStone('abcd-mega', 'abcd', twins)).toBeNull();
  });
});

describe('showdownName', () => {
  const name = (
    slug: string,
    speciesSlug: string,
    speciesName: string,
    defaultSlug = speciesSlug,
  ) =>
    showdownName({ slug, speciesSlug, speciesName, isDefault: slug === defaultSlug, defaultSlug });

  it('uses the English species name for default forms', () => {
    expect(name('mr-mime', 'mr-mime', 'Mr. Mime')).toBe('Mr. Mime');
    expect(name('farfetchd', 'farfetchd', 'Farfetch’d')).toBe('Farfetch’d');
    expect(name('darmanitan-standard', 'darmanitan', 'Darmanitan', 'darmanitan-standard')).toBe(
      'Darmanitan',
    );
  });

  it('appends Title-Cased form tokens following Showdown conventions', () => {
    expect(name('raichu-alola', 'raichu', 'Raichu')).toBe('Raichu-Alola');
    expect(name('charizard-mega-x', 'charizard', 'Charizard')).toBe('Charizard-Mega-X');
    expect(name('mr-mime-galar', 'mr-mime', 'Mr. Mime')).toBe('Mr. Mime-Galar');
    expect(name('urshifu-rapid-strike', 'urshifu', 'Urshifu', 'urshifu-single-strike')).toBe(
      'Urshifu-Rapid-Strike',
    );
    expect(name('tauros-paldea-combat-breed', 'tauros', 'Tauros')).toBe('Tauros-Paldea-Combat');
    expect(name('indeedee-female', 'indeedee', 'Indeedee', 'indeedee-male')).toBe('Indeedee-F');
    expect(
      name('darmanitan-galar-standard', 'darmanitan', 'Darmanitan', 'darmanitan-standard'),
    ).toBe('Darmanitan-Galar');
    expect(name('toxtricity-amped-gmax', 'toxtricity', 'Toxtricity', 'toxtricity-amped')).toBe(
      'Toxtricity-Gmax',
    );
  });

  it('applies explicit overrides', () => {
    expect(name('necrozma-dusk', 'necrozma', 'Necrozma')).toBe('Necrozma-Dusk-Mane');
    expect(name('nidoran-f', 'nidoran-f', 'Nidoran♀')).toBe('Nidoran-F');
  });
});

describe('findPreEvolutionForm', () => {
  const ref = (id: number, slug: string, isDefault = false) => ({ id, slug, isDefault });
  const darumaka = [ref(554, 'darumaka', true), ref(10176, 'darumaka-galar')];
  const wooper = [ref(194, 'wooper', true), ref(10253, 'wooper-paldea')];

  it('matches the regional token, not the full suffix', () => {
    expect(
      findPreEvolutionForm('darmanitan-galar-standard', 'darmanitan', 'darumaka', darumaka)?.slug,
    ).toBe('darumaka-galar');
    expect(
      findPreEvolutionForm('darmanitan-galar-zen', 'darmanitan', 'darumaka', darumaka)?.slug,
    ).toBe('darumaka-galar');
  });

  it('falls back to the default form for default and non-matching regional forms', () => {
    expect(findPreEvolutionForm('darmanitan', 'darmanitan', 'darumaka', darumaka)?.slug).toBe(
      'darumaka',
    );
    // Alolan Raichu evolves from ordinary Pikachu; the Alola Cap is not an Alolan form.
    const pikachu = [ref(25, 'pikachu', true), ref(10100, 'pikachu-alola-cap')];
    expect(findPreEvolutionForm('raichu-alola', 'raichu', 'pikachu', pikachu)?.slug).toBe(
      'pikachu',
    );
    // A default-form evolution cannot be told apart by its identifier (curated instead).
    expect(findPreEvolutionForm('clodsire', 'clodsire', 'wooper', wooper)?.slug).toBe('wooper');
  });

  it('returns null when the pre-evolution species has no forms', () => {
    expect(findPreEvolutionForm('raichu', 'raichu', 'pikachu', [])).toBeNull();
  });
});

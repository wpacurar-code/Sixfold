import { describe, expect, it } from 'vitest';

import { fixtureContext, fixtureItem, fixturePokemon } from '@/test/fixtures/data';
import { memberOf, rbTeam, svGarchomp, svTeam } from '@/test/fixtures/teams';

import { dockInsights, insertMember, reorderAnnouncer, slotInfo, slotName } from './dock-model';

const sv = fixtureContext('scarlet-violet');

describe('slotInfo', () => {
  it('resolves what a slot shows', () => {
    const info = slotInfo(svGarchomp(), sv);
    expect(info.title).toBe('Chompy');
    expect(info.speciesName).toBe('Garchomp');
    expect(info.types).toEqual(['dragon', 'ground']);
    expect(info.item?.id).toBe(fixtureItem('choice-scarf').id);
    expect(info.moveTypes).toEqual(['ground', 'dragon', 'rock', 'normal']);
    expect(info.moveNames).toEqual(['Earthquake', 'Dragon Claw', 'Stone Edge', 'Swords Dance']);
    expect(info.errors).toEqual([]);
    expect(slotName(info)).toBe('Chompy (Garchomp)');
  });

  it('reports validation issues and empty move slots', () => {
    const info = slotInfo(svGarchomp({ nickname: null, moveSlugs: ['spore'] }), sv);
    expect(slotName(info)).toBe('Garchomp');
    expect(info.moveTypes).toEqual(['grass', null, null, null]);
    expect(info.errors.map((i) => i.code)).toContain('move-not-learnable');
    expect(info.warnings.map((i) => i.code)).toContain('empty-move-slots');
  });

  it('shows the base form when no battle form is set', () => {
    const info = slotInfo(svGarchomp(), sv);
    expect(info.spriteId).toBe(fixturePokemon('garchomp').id);
  });

  it('shows a legal Gigantamax form', () => {
    const gmax = fixturePokemon('charizard-gmax');
    const member = memberOf('charizard', 'sword-shield', { battleFormId: gmax.id });
    const info = slotInfo(member, fixtureContext('sword-shield'));
    expect(info.spriteId).toBe(gmax.id);
    expect(info.speciesName).toBe('Charizard');
  });

  it('shows a Mega form, with its types, when the stone is held', () => {
    const mega = fixturePokemon('charizard-mega-x');
    const member = memberOf('charizard', 'national', {
      battleFormId: mega.id,
      itemSlug: 'charizardite-x',
    });
    const info = slotInfo(member, fixtureContext('national'));
    expect(info.spriteId).toBe(mega.id);
    expect(info.types).toEqual(['fire', 'dragon']);
  });

  it('falls back to the base form when the battle form is not legal', () => {
    const member = memberOf('charizard', 'national', {
      battleFormId: fixturePokemon('charizard-mega-x').id,
    });
    const info = slotInfo(member, fixtureContext('national'));
    expect(info.spriteId).toBe(fixturePokemon('charizard').id);
    expect(info.types).toEqual(['fire', 'flying']);
  });
});

describe('dockInsights', () => {
  it('leads with the worst shared weakness and an offensive gap, at most two', () => {
    const insights = dockInsights(svTeam().members, sv);
    expect(insights).toHaveLength(2);
    expect(insights[0]).toEqual({ tone: 'bad', text: '3 weak to Grass' });
    expect(insights[1]?.tone).not.toBe('bad');
  });

  it('is positive when nothing is shared, and empty for an empty team', () => {
    expect(dockInsights([svGarchomp()], sv)[0]).toMatchObject({ tone: 'warn' });
    expect(dockInsights([svGarchomp()], sv)).toContainEqual({
      tone: 'good',
      text: 'No shared weaknesses',
    });
    expect(dockInsights([], sv)).toEqual([]);
  });

  it('counts the types the team does not cover, even without attacking moves', () => {
    const rb = fixtureContext('red-blue');
    const passive = memberOf('gengar', 'red-blue', { uid: 'g', moveSlugs: ['hypnosis'] });
    expect(dockInsights([passive], rb)).toContainEqual({
      tone: 'warn',
      text: '12 types uncovered',
    });
    expect(dockInsights(rbTeam().members, rb).length).toBeLessThanOrEqual(2);
  });
});

describe('insertMember', () => {
  const [a, b, c] = svTeam().members;

  it('inserts at the index, clamped', () => {
    if (!a || !b || !c) throw new Error('fixture');
    expect(insertMember([a, c], b, 1).map((m) => m.uid)).toEqual([a.uid, b.uid, c.uid]);
    expect(insertMember([a], b, 9).map((m) => m.uid)).toEqual([a.uid, b.uid]);
    expect(insertMember([a], b, -1).map((m) => m.uid)).toEqual([b.uid, a.uid]);
  });

  it('refuses duplicates and full teams', () => {
    if (!a) throw new Error('fixture');
    const full = svTeam().members;
    expect(insertMember(full, { ...a, uid: 'new' }, 0)).toBe(full);
    const one = [a];
    expect(insertMember(one, a, 0)).toBe(one);
  });
});

describe('reorderAnnouncer', () => {
  it('uses names and 1-based slots', () => {
    expect(reorderAnnouncer.start('Chompy (Garchomp)', 0, 6)).toBe(
      'Picked up Chompy (Garchomp), slot 1 of 6.',
    );
    expect(reorderAnnouncer.over('Gengar', 2, 6)).toBe('Gengar moved to slot 3 of 6.');
    expect(reorderAnnouncer.end('Gengar', 2, 6)).toBe('Gengar dropped in slot 3 of 6.');
    expect(reorderAnnouncer.cancel('Gengar', 1)).toBe(
      'Reordering cancelled. Gengar returned to slot 2.',
    );
  });
});

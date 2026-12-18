import { describe, expect, it } from 'vitest';

import { FIXTURE_NOW } from '@/test/fixtures/teams';

import { GameSlugSchema, TeamIdSchema, TeamSchema } from './model';

const team = (overrides: Record<string, unknown>) => ({
  id: 'team-1',
  name: 'Team',
  game: 'scarlet-violet',
  members: [],
  createdAt: FIXTURE_NOW,
  updatedAt: FIXTURE_NOW,
  ...overrides,
});

describe('TeamIdSchema', () => {
  it('accepts randomUUID ids and safe slugs', () => {
    for (const id of [crypto.randomUUID(), 'team-1', 't1', 'v0_import']) {
      expect(TeamIdSchema.safeParse(id).success).toBe(true);
    }
  });

  it.each(['__proto__', 'constructor', 'prototype', 'toString', 'hasOwnProperty'])(
    'rejects the inherited key %s',
    (id) => {
      expect(TeamIdSchema.safeParse(id).success).toBe(false);
      expect(TeamSchema.safeParse(team({ id })).success).toBe(false);
    },
  );

  it('rejects empty, oversized and odd-charset ids', () => {
    for (const id of ['', 'x'.repeat(65), 'a b', 'a/b', '../x', 'a\nb']) {
      expect(TeamIdSchema.safeParse(id).success).toBe(false);
    }
  });
});

describe('GameSlugSchema', () => {
  it('accepts real game slugs and rejects long or non-slug strings', () => {
    for (const slug of ['scarlet-violet', 'national', 'black-2-white-2', 'legends-za']) {
      expect(GameSlugSchema.safeParse(slug).success).toBe(true);
    }
    for (const slug of ['', 'a'.repeat(65), 'Scarlet', 'a b', '<script>', 'a--b']) {
      expect(GameSlugSchema.safeParse(slug).success).toBe(false);
    }
    expect(TeamSchema.safeParse(team({ game: 'x'.repeat(1000) })).success).toBe(false);
  });
});

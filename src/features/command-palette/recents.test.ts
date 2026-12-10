import { describe, expect, it } from 'vitest';

import {
  loadRecents,
  MAX_RECENTS,
  parseRecents,
  pushRecent,
  recordRecent,
  RECENTS_STORAGE_KEY,
  serializeRecents,
  type Recent,
} from './recents';

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
}

describe('parseRecents', () => {
  it('round-trips through serializeRecents', () => {
    const recents: Recent[] = [
      { kind: 'pokemon', id: 445 },
      { kind: 'command', id: 'nav.home' },
    ];
    expect(parseRecents(serializeRecents(recents))).toEqual(recents);
  });

  it.each([
    ['missing', null],
    ['not JSON', '{oops'],
    ['wrong envelope', JSON.stringify([{ kind: 'command', id: 'nav.home' }])],
    ['unknown version', JSON.stringify({ version: 2, items: [] })],
  ])('returns nothing for %s data', (_label, raw) => {
    expect(parseRecents(raw)).toEqual([]);
  });

  it('drops invalid and duplicate entries but keeps the rest', () => {
    const raw = JSON.stringify({
      version: 1,
      items: [
        { kind: 'pokemon', id: 445 },
        { kind: 'pokemon', id: -1 },
        { kind: 'command', id: '' },
        { kind: 'spell', id: 'x' },
        'junk',
        { kind: 'pokemon', id: 445 },
        { kind: 'command', id: 'team.undo' },
      ],
    });
    expect(parseRecents(raw)).toEqual([
      { kind: 'pokemon', id: 445 },
      { kind: 'command', id: 'team.undo' },
    ]);
  });

  it(`keeps at most ${MAX_RECENTS}`, () => {
    const items = Array.from({ length: 9 }, (_, i) => ({ kind: 'pokemon', id: i + 1 }));
    expect(parseRecents(JSON.stringify({ version: 1, items }))).toHaveLength(MAX_RECENTS);
  });
});

describe('pushRecent', () => {
  it('moves an existing entry to the front instead of duplicating it', () => {
    const list: Recent[] = [
      { kind: 'command', id: 'a' },
      { kind: 'pokemon', id: 1 },
    ];
    expect(pushRecent(list, { kind: 'pokemon', id: 1 })).toEqual([
      { kind: 'pokemon', id: 1 },
      { kind: 'command', id: 'a' },
    ]);
  });

  it('treats a command and a Pokémon with the same id text as different entries', () => {
    const list = pushRecent([{ kind: 'command', id: '1' }], { kind: 'pokemon', id: 1 });
    expect(list).toHaveLength(2);
  });

  it(`drops the oldest beyond ${MAX_RECENTS}`, () => {
    let list: Recent[] = [];
    for (let id = 1; id <= MAX_RECENTS + 2; id++) list = pushRecent(list, { kind: 'pokemon', id });
    expect(list.map((r) => r.id)).toEqual([7, 6, 5, 4, 3]);
  });
});

describe('storage', () => {
  it('records uses newest first under the palette key', () => {
    const storage = memoryStorage();
    recordRecent({ kind: 'command', id: 'nav.home' }, storage);
    recordRecent({ kind: 'pokemon', id: 445 }, storage);
    expect(loadRecents(storage)).toEqual([
      { kind: 'pokemon', id: 445 },
      { kind: 'command', id: 'nav.home' },
    ]);
    expect(storage.data.has(RECENTS_STORAGE_KEY)).toBe(true);
  });

  it('starts over when the stored value is corrupt', () => {
    const storage = memoryStorage({ [RECENTS_STORAGE_KEY]: 'not json' });
    expect(recordRecent({ kind: 'pokemon', id: 25 }, storage)).toEqual([
      { kind: 'pokemon', id: 25 },
    ]);
  });

  it('never throws when storage does', () => {
    const broken = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('quota');
      },
    };
    expect(loadRecents(broken)).toEqual([]);
    expect(recordRecent({ kind: 'pokemon', id: 25 }, broken)).toEqual([
      { kind: 'pokemon', id: 25 },
    ]);
    expect(loadRecents(null)).toEqual([]);
  });
});

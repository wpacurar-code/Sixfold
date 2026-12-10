import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { col, CsvError, parseCsv } from '../csv.ts';
import { readTable } from '../tables.ts';

const FIXTURES = path.join(import.meta.dirname, '..', '__fixtures__');

const QuirkRow = z.object({
  id: col.int,
  name: col.text,
  note: col.textOrNull,
  flag: col.bool.nullable(),
});

describe('parseCsv', () => {
  it('handles quoted commas, escaped quotes, multi-line fields, form feeds and empty = null', async () => {
    const text = await readFile(path.join(FIXTURES, 'quirks.csv'), 'utf8');
    expect(parseCsv(text, QuirkRow, 'quirks')).toEqual([
      { id: 1, name: 'plain', note: null, flag: false },
      {
        id: 2,
        name: 'quoted, with comma',
        note: 'line one\nline two\fafter form feed',
        flag: true,
      },
      { id: 3, name: 'say "hi"', note: 'trailing', flag: null },
    ]);
  });

  it('coerces integers (including negatives) and strips undeclared columns', () => {
    const rows = parseCsv('a,b,extra\n-1,7,x\n', z.object({ a: col.int, b: col.intOrNull }));
    expect(rows).toEqual([{ a: -1, b: 7 }]);
  });

  it('skips blank lines', () => {
    expect(parseCsv('a\n1\n\n2\n', z.object({ a: col.int }))).toHaveLength(2);
  });

  it('reports the table and line of an invalid row', () => {
    expect(() => parseCsv('a\n1\nx\n', z.object({ a: col.int }), 'demo')).toThrow(
      /demo: row 3 is invalid/,
    );
  });

  it('rejects an empty value in a non-nullable column', () => {
    expect(() => parseCsv('a,b\n1,\n', z.object({ a: col.int, b: col.int }))).toThrow(CsvError);
  });

  it('rejects malformed CSV', () => {
    expect(() => parseCsv('a,b\n"unterminated,1\n', z.object({ a: col.text }), 'bad')).toThrow(
      /^bad: /,
    );
  });
});

describe('readTable', () => {
  it('reads a CSV file with its row schema', async () => {
    const rows = await readTable(
      path.join(FIXTURES, 'mini'),
      'pokemon_colors',
      z.object({ id: col.int, identifier: col.text }),
    );
    expect(rows).toContainEqual({ id: 10, identifier: 'yellow' });
  });
});

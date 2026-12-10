/**
 * CSV parsing for PokeAPI's canonical tables.
 *
 * Upstream format: UTF-8, LF, header row, RFC 4180 quoting (prose and flavor text contain
 * quoted commas and newlines), empty field = NULL, booleans as 0/1. Every table is parsed
 * against a Zod row schema so a renamed or retyped upstream column fails loudly.
 */
import Papa from 'papaparse';
import { z } from 'zod';

type RawRow = Record<string, string | null>;

const integer = z
  .string()
  .regex(/^-?\d+$/, 'integer')
  .transform((value) => Number(value));

/** Column codecs for row schemas (input: raw string or `null` for an empty field). */
export const col = {
  int: integer,
  intOrNull: integer.nullable(),
  bool: z.enum(['0', '1']).transform((value) => value === '1'),
  text: z.string(),
  textOrNull: z.string().nullable(),
} as const;

export class CsvError extends Error {
  override name = 'CsvError';
}

/**
 * Parses CSV text into typed rows.
 *
 * @param label Table name used in error messages.
 * @throws CsvError on malformed CSV or on the first row that does not match `schema`.
 */
export function parseCsv<O>(text: string, schema: z.ZodType<O>, label = 'csv'): O[] {
  const result = Papa.parse<RawRow>(text, {
    header: true,
    delimiter: ',',
    skipEmptyLines: true,
    transform: (value: string) => (value === '' ? null : value),
  });
  const [firstError] = result.errors;
  if (firstError) {
    throw new CsvError(`${label}: ${firstError.message} (row ${String(firstError.row)})`);
  }
  return result.data.map((raw, index) => {
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      throw new CsvError(
        `${label}: row ${String(index + 2)} is invalid: ${z.prettifyError(parsed.error)}`,
      );
    }
    return parsed.data;
  });
}

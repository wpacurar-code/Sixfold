/**
 * Console report of an ETL run: counts, file sizes, per-game pools and grouped warnings.
 * Printed only (never written) so that the committed output stays deterministic.
 */
import type { Dataset } from './dataset.ts';
import type { OutputFile } from './emit.ts';
import { WARNING_MESSAGES, type EtlWarning, type WarningCode } from './warnings.ts';

const kb = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`;

/** Subjects listed per warning group before eliding the rest. */
const MAX_SUBJECTS = 8;

/** One line per (scope, code): count, message and the first few subjects. */
export function summarizeWarnings(warnings: readonly EtlWarning[]): string[] {
  const groups = new Map<string, { scope: string; code: WarningCode; subjects: string[] }>();
  for (const { scope, code, subject } of warnings) {
    const key = `${scope}|${code}`;
    const group = groups.get(key) ?? { scope, code, subjects: [] };
    group.subjects.push(subject);
    groups.set(key, group);
  }
  return [...groups.values()].map(({ scope, code, subjects }) => {
    const shown = subjects.slice(0, MAX_SUBJECTS).join(', ');
    const more =
      subjects.length > MAX_SUBJECTS ? `, … +${String(subjects.length - MAX_SUBJECTS)}` : '';
    const total = String(subjects.length).padStart(4);
    return `${total} × ${scope}: ${WARNING_MESSAGES[code]} (${shown}${more})`;
  });
}

export function formatReport(
  dataset: Dataset,
  files: readonly OutputFile[],
  removed: readonly string[],
): string {
  const lines: string[] = [];
  const speciesById = new Map(dataset.pokemon.pokemon.map((p) => [p.id, p.speciesId]));
  const count = (n: number) => String(n);
  lines.push(
    `pokemon ${count(dataset.pokemon.pokemon.length)}, moves ${count(dataset.moves.moves.length)}, ` +
      `abilities ${count(dataset.abilities.abilities.length)}, items ${count(dataset.items.items.length)}`,
    '',
    `${'pool'.padEnd(34)} entries species transfer items`,
  );
  for (const shard of dataset.shards) {
    const species = new Set(shard.pool.map((e) => speciesById.get(e.id))).size;
    const transferOnly = shard.pool.filter((e) => Object.keys(e.dex).length === 0).length;
    lines.push(
      [
        shard.game.padEnd(34),
        count(shard.pool.length).padStart(7),
        count(species).padStart(7),
        count(transferOnly).padStart(8),
        count(shard.items.length).padStart(5),
      ].join(' '),
    );
  }
  let total = 0;
  lines.push('', 'files:');
  for (const file of files) {
    const bytes = Buffer.byteLength(file.content, 'utf8');
    total += bytes;
    lines.push(`  ${file.path.padEnd(48)} ${kb(bytes).padStart(10)}`);
  }
  lines.push(`  ${'total'.padEnd(48)} ${kb(total).padStart(10)}`);
  if (removed.length > 0) lines.push('', `removed stale files: ${removed.join(', ')}`);
  lines.push(
    '',
    `warnings (${count(dataset.warnings.length)}):`,
    ...summarizeWarnings(dataset.warnings),
  );
  return lines.join('\n');
}

/**
 * `npm run data:build` — the ETL entry point:
 *   source.lock.json → download CSVs (cached) → parse → transform → validate → invariants →
 *   emit content-hashed JSON into public/data → print report.
 */
import path from 'node:path';

import { CACHE_ROOT, OUTPUT_DIR, readSourceLock, tableUrl } from './config.ts';
import { buildDataset } from './dataset.ts';
import { emitDataset } from './emit.ts';
import { ensureTables } from './fetch.ts';
import { checkInvariants } from './invariants.ts';
import { formatReport } from './report.ts';
import { loadTables, TABLE_NAMES } from './tables.ts';

async function main(): Promise<void> {
  const started = performance.now();
  const lock = await readSourceLock();
  const cacheDir = path.join(CACHE_ROOT, lock.sha);
  const downloaded = await ensureTables(TABLE_NAMES, cacheDir, (table) => tableUrl(lock, table), {
    log: (message) => {
      console.log(message);
    },
  });
  console.log(`source ${lock.repo}@${lock.sha.slice(0, 12)} (${String(downloaded)} downloaded)`);

  const dataset = buildDataset(await loadTables(cacheDir));
  const failures = checkInvariants(dataset);
  if (failures.length > 0) {
    console.error(`invariants failed (${String(failures.length)}); nothing written:`);
    for (const failure of failures) console.error(`  - ${failure}`);
    process.exitCode = 1;
    return;
  }

  const result = await emitDataset(dataset, OUTPUT_DIR, lock);
  console.log(formatReport(dataset, result.files, result.removed));
  console.log(`\ndone in ${((performance.now() - started) / 1000).toFixed(1)} s`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});

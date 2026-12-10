import { isDataLoadError } from '@/data/loaders';

/** Plain-text report for bug reports: what failed, where, and in which browser. */
export function errorDetails(error: unknown): string {
  const lines = [`Time: ${new Date().toISOString()}`, `URL: ${location.href}`];
  lines.push(`Browser: ${navigator.userAgent}`);
  if (error instanceof Error) {
    lines.push(`Error: ${error.name}: ${error.message}`);
    if (isDataLoadError(error)) {
      lines.push(`Data: kind=${error.kind} url=${error.url} status=${String(error.status ?? '-')}`);
      for (const issue of error.issues) {
        lines.push(`  - ${issue.path.join('.') || '(root)'}: ${issue.message}`);
      }
    }
    if (error.stack) lines.push('', error.stack);
  } else {
    lines.push(`Error: ${String(error)}`);
  }
  return lines.join('\n');
}

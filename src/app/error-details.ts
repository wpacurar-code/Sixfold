import { isDataLoadError } from '@/data/loaders';

/** Longest URL copied into a report. */
const MAX_URL_LENGTH = 200;

/**
 * The page URL without query or hash: share links carry a whole team in `?d=`, and search
 * params can hold anything the user typed. Clamped so a crafted path stays short too.
 */
export function reportUrl(href: string): string {
  const end = href.search(/[?#]/);
  const bare = end === -1 ? href : href.slice(0, end);
  return bare.length > MAX_URL_LENGTH ? `${bare.slice(0, MAX_URL_LENGTH - 1)}…` : bare;
}

/** Plain-text report for bug reports: what failed, where, and in which browser. */
export function errorDetails(error: unknown): string {
  const lines = [`Time: ${new Date().toISOString()}`, `URL: ${reportUrl(location.href)}`];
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

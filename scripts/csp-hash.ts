/**
 * Content-Security-Policy consistency check.
 *
 * The CSP lives in three places: the `<meta http-equiv>` in `index.html` (every host, including
 * GitHub Pages) and the response headers in `public/_headers` (Netlify, Cloudflare Pages) and
 * `vercel.json` (Vercel). The meta policy is the source of truth; the header policies must equal
 * it plus the header-only directives (`frame-ancestors`, which browsers ignore in a meta tag, and
 * `upgrade-insecure-requests`). `script-src` must allow exactly the sha256 of each inline script
 * in `index.html`, byte for byte.
 *
 * Usage:
 *   node scripts/csp-hash.ts          print the inline-script hash and check all three files
 *   node scripts/csp-hash.ts --write  replace the old hash with the current one in all three files
 *
 * `scripts/__tests__/csp-hash.test.ts` runs the same check in CI.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.join(import.meta.dirname, '..');

export const CSP_FILES = {
  html: 'index.html',
  headers: 'public/_headers',
  vercel: 'vercel.json',
} as const;

/** Directives that only take effect as a response header, or are only wanted there. */
export const HEADER_ONLY_DIRECTIVES = ['frame-ancestors', 'upgrade-insecure-requests'] as const;

/** Bodies of the inline (non-`src`) scripts, exactly as written between the tags. */
export function inlineScripts(html: string): string[] {
  const scripts: string[] = [];
  for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const attributes = match[1] ?? '';
    if (/\bsrc\s*=/i.test(attributes)) continue;
    scripts.push(match[2] ?? '');
  }
  return scripts;
}

/** A CSP source expression for `content`, e.g. `'sha256-…='`. */
export function sha256Source(content: string): string {
  return `'sha256-${createHash('sha256').update(content, 'utf8').digest('base64')}'`;
}

const CSP_META_TAG = /<meta\b[^>]*http-equiv\s*=\s*["']Content-Security-Policy["'][^>]*>/i;

export function metaPolicy(html: string): string | undefined {
  const tag = CSP_META_TAG.exec(html)?.[0];
  return tag ? /\bcontent\s*=\s*"([^"]*)"/i.exec(tag)?.[1] : undefined;
}

/** The CSP of the `/*` rule in a Netlify / Cloudflare Pages `_headers` file. */
export function headersFilePolicy(text: string): string | undefined {
  return /^[ \t]+Content-Security-Policy:[ \t]*(.+?)[ \t]*$/im.exec(text)?.[1];
}

interface VercelConfig {
  headers?: { source: string; headers: { key: string; value: string }[] }[];
}

export function vercelPolicy(json: string): string | undefined {
  const config = JSON.parse(json) as VercelConfig;
  for (const rule of config.headers ?? []) {
    const csp = rule.headers.find((h) => h.key.toLowerCase() === 'content-security-policy');
    if (csp) return csp.value;
  }
  return undefined;
}

/** Directive name → normalised value, in order. */
export function parsePolicy(policy: string): Map<string, string> {
  const directives = new Map<string, string>();
  for (const part of policy.split(';')) {
    const [name, ...values] = part.trim().split(/\s+/);
    if (!name) continue;
    directives.set(name.toLowerCase(), values.join(' '));
  }
  return directives;
}

export function scriptHashes(policy: string): string[] {
  const scriptSrc = parsePolicy(policy).get('script-src') ?? '';
  return scriptSrc.split(' ').filter((source) => source.startsWith("'sha256-"));
}

export interface CspReport {
  /** Hashes `script-src` must allow, one per inline script in `index.html`. */
  expected: string[];
  problems: string[];
}

const FIX_HINT =
  'Run `node scripts/csp-hash.ts --write` to update the hash in all three files ' +
  '(see docs/security/headers.md).';

export function checkCsp(root: string = ROOT): CspReport {
  const read = (file: string) => readFileSync(path.join(root, file), 'utf8');
  const html = read(CSP_FILES.html);
  const expected = inlineScripts(html).map(sha256Source);
  const problems: string[] = [];

  const meta = metaPolicy(html);
  const policies: [string, string | undefined][] = [
    [`${CSP_FILES.html} <meta>`, meta],
    [CSP_FILES.headers, headersFilePolicy(read(CSP_FILES.headers))],
    [CSP_FILES.vercel, vercelPolicy(read(CSP_FILES.vercel))],
  ];

  for (const [where, policy] of policies) {
    if (policy === undefined) {
      problems.push(`${where}: no Content-Security-Policy found.`);
      continue;
    }
    const actual = scriptHashes(policy);
    if ([...actual].sort().join(' ') !== [...expected].sort().join(' ')) {
      problems.push(
        `${where}: script-src allows [${actual.join(', ')}] but the inline scripts in ` +
          `${CSP_FILES.html} hash to [${expected.join(', ')}]. ${FIX_HINT}`,
      );
    }
  }

  if (meta !== undefined) {
    const metaDirectives = parsePolicy(meta);
    if (metaDirectives.has('frame-ancestors')) {
      problems.push(`${CSP_FILES.html} <meta>: frame-ancestors is ignored in a meta CSP.`);
    }
    const firstScript = html.search(/<script\b/i);
    // Position of the tag itself: comments may mention the policy before it.
    const metaTag = CSP_META_TAG.exec(html)?.index ?? -1;
    if (firstScript !== -1 && metaTag > firstScript) {
      problems.push(`${CSP_FILES.html}: the CSP <meta> must come before the first <script>.`);
    }
    for (const [where, policy] of policies.slice(1)) {
      if (policy === undefined) continue;
      const headerDirectives = parsePolicy(policy);
      const strip = (directives: Map<string, string>) =>
        [...directives]
          .filter(([name]) => !(HEADER_ONLY_DIRECTIVES as readonly string[]).includes(name))
          .map(([name, value]) => `${name} ${value}`.trim())
          .join('; ');
      if (strip(headerDirectives) !== strip(metaDirectives)) {
        problems.push(
          `${where}: the policy differs from the ${CSP_FILES.html} <meta> policy beyond ` +
            `${HEADER_ONLY_DIRECTIVES.join(' and ')}.\n  header: ${strip(headerDirectives)}\n` +
            `  meta:   ${strip(metaDirectives)}`,
        );
      }
      for (const name of HEADER_ONLY_DIRECTIVES) {
        if (!headerDirectives.has(name)) problems.push(`${where}: missing ${name}.`);
      }
    }
  }

  return { expected, problems };
}

/** Replace every `'sha256-…'` source in the three files with the current inline-script hash. */
export function writeHash(root: string = ROOT): string[] {
  const { expected } = checkCsp(root);
  if (expected.length !== 1) {
    throw new Error(
      `Expected exactly one inline script in ${CSP_FILES.html}, found ${String(expected.length)}; ` +
        'update script-src by hand.',
    );
  }
  const [hash] = expected as [string];
  const changed: string[] = [];
  for (const file of Object.values(CSP_FILES)) {
    const full = path.join(root, file);
    const before = readFileSync(full, 'utf8');
    const after = before.replace(/'sha256-[A-Za-z0-9+/=]+'/g, hash);
    if (after !== before) {
      writeFileSync(full, after);
      changed.push(file);
    }
  }
  return changed;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--write')) {
    const changed = writeHash();
    console.log(changed.length > 0 ? `Updated ${changed.join(', ')}.` : 'Already up to date.');
  }
  const { expected, problems } = checkCsp();
  console.log(`Inline script hash(es): ${expected.join(' ')}`);
  if (problems.length > 0) {
    console.error(problems.map((p) => `✗ ${p}`).join('\n'));
    process.exitCode = 1;
  } else {
    console.log('✓ index.html, public/_headers and vercel.json agree.');
  }
}

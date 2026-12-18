import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import {
  checkCsp,
  CSP_FILES,
  headersFilePolicy,
  inlineScripts,
  metaPolicy,
  parsePolicy,
  ROOT,
  sha256Source,
  vercelPolicy,
  writeHash,
} from '../csp-hash.ts';

describe('Content-Security-Policy (index.html, public/_headers, vercel.json)', () => {
  it('allows exactly the inline script hashes, and the three policies agree', () => {
    const { expected, problems } = checkCsp();
    expect(expected).toHaveLength(1);
    // On failure, each problem carries a fix hint (`node scripts/csp-hash.ts --write`).
    expect(problems, problems.join('\n\n')).toEqual([]);
  });

  it('keeps the meta policy strict', () => {
    const meta = parsePolicy(metaPolicy(readFileSync(path.join(ROOT, 'index.html'), 'utf8')) ?? '');
    expect(meta.get('default-src')).toBe("'self'");
    expect(meta.get('object-src')).toBe("'none'");
    expect(meta.get('base-uri')).toBe("'self'");
    expect(meta.get('script-src')).not.toMatch(/unsafe-(inline|eval)|\*|https?:|data:/);
    expect(meta.get('style-src')).not.toContain('unsafe-inline');
  });
});

describe('csp-hash helpers', () => {
  const html = (script: string, policy: string) =>
    `<head><meta http-equiv="Content-Security-Policy" content="${policy}" />` +
    `<script>${script}</script><script type="module" src="/src/main.tsx"></script></head>`;

  it('hashes inline scripts byte for byte and skips external ones', () => {
    const scripts = inlineScripts(html('\n  a();\n', ''));
    expect(scripts).toEqual(['\n  a();\n']);
    // Known vector: sha256("") in base64.
    expect(sha256Source('')).toBe("'sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU='");
    expect(sha256Source('a')).not.toBe(sha256Source('a '));
  });

  it('reads the policy from each format', () => {
    expect(metaPolicy(html('', "default-src 'self'"))).toBe("default-src 'self'");
    expect(headersFilePolicy("/*\n  Content-Security-Policy: default-src 'none'\n")).toBe(
      "default-src 'none'",
    );
    expect(
      vercelPolicy(
        JSON.stringify({
          headers: [{ source: '/(.*)', headers: [{ key: 'Content-Security-Policy', value: 'x' }] }],
        }),
      ),
    ).toBe('x');
  });

  describe('against a fixture project', () => {
    let dir: string | undefined;
    afterEach(() => {
      if (dir) rmSync(dir, { recursive: true, force: true });
      dir = undefined;
    });

    function fixture(script: string, hash: string, headerExtra = "; frame-ancestors 'none'") {
      dir = mkdtempSync(path.join(tmpdir(), 'csp-hash-'));
      const policy = `default-src 'self'; script-src 'self' ${hash}`;
      const full = `${policy}${headerExtra}; upgrade-insecure-requests`;
      mkdirSync(path.join(dir, 'public'));
      writeFileSync(path.join(dir, CSP_FILES.html), html(script, policy));
      writeFileSync(path.join(dir, CSP_FILES.headers), `/*\n  Content-Security-Policy: ${full}\n`);
      writeFileSync(
        path.join(dir, CSP_FILES.vercel),
        JSON.stringify({
          headers: [
            { source: '/(.*)', headers: [{ key: 'Content-Security-Policy', value: full }] },
          ],
        }),
      );
      return dir;
    }

    it('fails with a fix hint when the inline script changes, and --write repairs it', () => {
      const root = fixture('changed();', sha256Source('original();'));
      const { problems } = checkCsp(root);
      expect(problems).toHaveLength(3);
      expect(problems[0]).toContain('node scripts/csp-hash.ts --write');

      expect(writeHash(root).sort()).toEqual(Object.values(CSP_FILES).sort());
      expect(checkCsp(root).problems).toEqual([]);
    });

    it('fails when a header policy drifts from the meta policy', () => {
      const root = fixture('a();', sha256Source('a();'), "; frame-ancestors 'none'; img-src *");
      const { problems } = checkCsp(root);
      expect(problems.join('\n')).toMatch(/differs from the index\.html <meta> policy/);
    });

    it('fails when the CSP <meta> comes after a script, even if a comment mentions it first', () => {
      const root = fixture('a();', sha256Source('a();'));
      const file = path.join(root, CSP_FILES.html);
      const original = readFileSync(file, 'utf8');
      const meta = /<meta\b[^>]*Content-Security-Policy[^>]*>/i.exec(original)?.[0] ?? '';
      const moved = original
        .replace(meta, '')
        .replace('</head>', `${meta}\n</head>`)
        .replace('<head>', '<head>\n<!-- Content-Security-Policy: see below -->');
      writeFileSync(file, moved);
      expect(checkCsp(root).problems.join('\n')).toMatch(/must come before the first <script>/);
    });

    it('fails when a header policy lacks frame-ancestors', () => {
      const root = fixture('a();', sha256Source('a();'), '');
      expect(checkCsp(root).problems.join('\n')).toMatch(/missing frame-ancestors/);
    });
  });
});

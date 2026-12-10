import { describe, expect, it } from 'vitest';

import { decodeShare, type SharedTeam } from '@/domain';
import { svTeam } from '@/test/fixtures/teams';

import {
  buildShareUrl,
  normalizeBase,
  normalizePayload,
  payloadFromUrl,
  shareHint,
  shareUrlFor,
} from './url';

const team: SharedTeam = (() => {
  const { name, game, members } = svTeam();
  return { name, game, members };
})();

describe('normalizeBase', () => {
  it.each([
    [undefined, '/'],
    ['', '/'],
    ['/', '/'],
    ['app', '/app/'],
    ['/app', '/app/'],
    ['/nested/app/', '/nested/app/'],
  ])('%j → %j', (base, expected) => {
    expect(normalizeBase(base)).toBe(expected);
  });
});

describe('buildShareUrl', () => {
  it('builds an absolute /share URL with the encoded team', () => {
    const url = new URL(buildShareUrl(team, { origin: 'https://sixfold.example', base: '/' }));
    expect(url.origin).toBe('https://sixfold.example');
    expect(url.pathname).toBe('/share');
    const payload = url.searchParams.get('t');
    expect(payload).toMatch(/^v1\./);
    const decoded = decodeShare(payload ?? '');
    expect(decoded.ok && decoded.value.name).toBe('Paldea Squad');
  });

  it('respects a sub-path base', () => {
    const url = buildShareUrl(team, { origin: 'https://example.org', base: '/apps/sixfold/' });
    expect(url).toMatch(/^https:\/\/example\.org\/apps\/sixfold\/share\?t=v1\./);
  });

  it('percent-encodes payload characters that URLSearchParams would mangle', () => {
    const url = buildShareUrl(team, { origin: 'https://x.test' });
    const query = url.slice(url.indexOf('?') + 1);
    expect(query).not.toMatch(/[+$]/);
  });

  it('uses the running app location', () => {
    expect(shareUrlFor(team).startsWith(`${window.location.origin}/share?t=v1.`)).toBe(true);
  });
});

describe('payloadFromUrl', () => {
  it('round-trips with buildShareUrl', () => {
    const url = buildShareUrl(team, { origin: 'https://sixfold.example' });
    const payload = payloadFromUrl(url);
    expect(payload).not.toBeNull();
    const decoded = decodeShare(payload ?? '');
    expect(decoded.ok).toBe(true);
    if (decoded.ok) expect(decoded.value.members).toHaveLength(6);
  });

  it('accepts relative links and bare payloads', () => {
    expect(payloadFromUrl('/share?t=v1.abc')).toBe('v1.abc');
    expect(payloadFromUrl('  v1.abc+def ')).toBe('v1.abc+def');
  });

  it('restores a + that was decoded as a space', () => {
    expect(payloadFromUrl('https://x.test/share?t=v1.a+b')).toBe('v1.a+b');
    expect(normalizePayload(' v1.a b ')).toBe('v1.a+b');
  });

  it('returns null without a payload', () => {
    expect(payloadFromUrl('https://x.test/share')).toBeNull();
    expect(payloadFromUrl('https://x.test/share?t=')).toBeNull();
    expect(payloadFromUrl('http://[broken')).toBeNull();
  });
});

describe('shareHint', () => {
  it('drops the protocol and keeps the base', () => {
    expect(shareHint({ origin: 'https://sixfold.example' })).toBe('sixfold.example/share');
    expect(shareHint({ origin: 'http://localhost:5173', base: '/app/' })).toBe(
      'localhost:5173/app/share',
    );
  });
});

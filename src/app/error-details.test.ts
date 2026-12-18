import { describe, expect, it } from 'vitest';

import { errorDetails, reportUrl } from './error-details';

describe('reportUrl (SEC-21)', () => {
  it('drops the query and hash (share payloads, typed searches)', () => {
    expect(reportUrl('https://sixfold.app/share?t=v1.SECRETTEAM#x')).toBe(
      'https://sixfold.app/share',
    );
    expect(reportUrl('https://sixfold.app/teams/abc/build?q=pika')).toBe(
      'https://sixfold.app/teams/abc/build',
    );
    expect(reportUrl('https://sixfold.app/#frag')).toBe('https://sixfold.app/');
  });

  it('caps very long paths at 200 characters', () => {
    const url = reportUrl(`https://sixfold.app/${'a'.repeat(5_000)}`);
    expect(url).toHaveLength(200);
  });

  it('is what errorDetails reports', () => {
    window.history.replaceState(null, '', '/share?t=v1.PAYLOAD#hash');
    const details = errorDetails(new Error('boom'));
    expect(details).toContain(`URL: ${location.origin}/share\n`);
    expect(details).not.toContain('PAYLOAD');
    window.history.replaceState(null, '', '/');
  });
});

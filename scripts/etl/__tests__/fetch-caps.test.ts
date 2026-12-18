import { describe, expect, it, vi } from 'vitest';

import { DEFAULT_MAX_BYTES, DEFAULT_TIMEOUT_MS, fetchText } from '../fetch.ts';

const streamOf = (chunks: readonly string[]) => {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
};

describe('fetchText caps (SEC-11)', () => {
  it('defaults to a 30 s timeout and a 50 MB cap', () => {
    expect(DEFAULT_TIMEOUT_MS).toBe(30_000);
    expect(DEFAULT_MAX_BYTES).toBe(50 * 1024 * 1024);
  });

  it('passes an abort signal to every attempt and retries a timed-out one', async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockImplementationOnce(
        (_url, init) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => {
              reject(init.signal?.reason as Error);
            });
          }),
      )
      .mockResolvedValueOnce(new Response('a,b\n'));
    await expect(
      fetchText('https://x/t.csv', { fetchImpl, backoffMs: 1, timeoutMs: 20 }),
    ).resolves.toBe('a,b\n');
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    for (const [, init] of fetchImpl.mock.calls) expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it('rejects an oversized content-length without retrying', async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        new Response('tiny', { headers: { 'content-length': String(DEFAULT_MAX_BYTES + 1) } }),
      );
    await expect(fetchText('https://x/big.csv', { fetchImpl, backoffMs: 1 })).rejects.toThrow(
      /larger than/,
    );
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('rejects a body that streams past the cap even without content-length', async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(streamOf(['0123456789', '0123456789', '0123456789'])));
    await expect(
      fetchText('https://x/stream.csv', { fetchImpl, backoffMs: 1, maxBytes: 25 }),
    ).rejects.toThrow(/larger than 25 bytes/);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('reads multi-chunk UTF-8 bodies within the cap unchanged', async () => {
    const text = 'id,name\n1,Flabébé\n2,ピカチュウ\n';
    const bytes = new TextEncoder().encode(text);
    const split = new ReadableStream<Uint8Array>({
      start(controller) {
        // Split inside a multi-byte character.
        controller.enqueue(bytes.slice(0, 15));
        controller.enqueue(bytes.slice(15));
        controller.close();
      },
    });
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(new Response(split));
    await expect(fetchText('https://x/u.csv', { fetchImpl })).resolves.toBe(text);
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';

const htmlToImage = vi.hoisted(() => ({
  toPng: vi.fn(() => Promise.resolve('data:image/png;base64,AAAA')),
  toBlob: vi.fn(() => Promise.resolve(new Blob(['png'], { type: 'image/png' }))),
}));
vi.mock('html-to-image', () => htmlToImage);

import {
  downloadDataUrl,
  EXPORT_EXCLUDE_ATTR,
  exportFilename,
  exportFilter,
  renderCardPng,
  slugify,
} from './export';

beforeEach(() => {
  htmlToImage.toPng.mockClear();
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: { ready: Promise.resolve() },
  });
});

describe('exportFilename', () => {
  it.each([
    ['Paldea Squad', 'paldea-squad-sixfold.png'],
    ['  Sand   Offense!! ', 'sand-offense-sixfold.png'],
    ['Flabébé & Friends', 'flabebe-friends-sixfold.png'],
    ['☀️☀️', 'team-sixfold.png'],
    ['', 'team-sixfold.png'],
  ])('%j → %j', (name, filename) => {
    expect(exportFilename(name)).toBe(filename);
  });

  it('caps long names without a trailing dash', () => {
    const slug = slugify(`${'a'.repeat(47)} bcd`);
    expect(slug).toBe('a'.repeat(47));
    expect(slugify('x'.repeat(80))).toHaveLength(48);
  });
});

describe('exportFilter', () => {
  it('drops nodes marked for exclusion', () => {
    const kept = document.createElement('div');
    const dropped = document.createElement('div');
    dropped.setAttribute(EXPORT_EXCLUDE_ATTR, '');
    expect(exportFilter(kept)).toBe(true);
    expect(exportFilter(dropped)).toBe(false);
    expect(exportFilter(document.createTextNode('x'))).toBe(true);
  });
});

describe('renderCardPng', () => {
  it('waits for images, then renders at 2× with the export filter', async () => {
    const node = document.createElement('div');
    const img = document.createElement('img');
    img.loading = 'lazy';
    const decode = vi.fn(() => Promise.reject(new Error('broken')));
    img.decode = decode;
    node.append(img);

    await expect(renderCardPng(node)).resolves.toMatch(/^data:image\/png/);
    expect(decode).toHaveBeenCalledOnce();
    expect(img.loading).toBe('eager');
    expect(htmlToImage.toPng).toHaveBeenCalledWith(
      node,
      expect.objectContaining({ pixelRatio: 2, cacheBust: true, width: 1200, height: 630 }),
    );
  });
});

describe('downloadDataUrl', () => {
  it('clicks a temporary download link', () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {
      expect(document.querySelector('a[download="x.png"]')).not.toBeNull();
    });
    downloadDataUrl('data:image/png;base64,AAAA', 'x.png');
    expect(click).toHaveBeenCalledOnce();
    expect(document.querySelector('a[download]')).toBeNull();
    click.mockRestore();
  });
});

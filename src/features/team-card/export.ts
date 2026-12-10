/**
 * PNG export of the team card with `html-to-image`.
 *
 * Before rasterising we wait for web fonts and for every `<img>` in the card to decode, so the
 * snapshot never catches a half-loaded artwork. Images are CORS-enabled (`crossOrigin`
 * anonymous; the sprite CDN answers `Access-Control-Allow-Origin: *`), which keeps the canvas
 * untainted. Interactive overlays (the holographic sheen) are marked `data-export-exclude` and
 * filtered out.
 */
import { toBlob, toPng } from 'html-to-image';

/** Native size of the card; exports are rendered at this size times `EXPORT_PIXEL_RATIO`. */
export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;
export const EXPORT_PIXEL_RATIO = 2;

/** Attribute marking nodes that must not appear in exports. */
export const EXPORT_EXCLUDE_ATTR = 'data-export-exclude';

const MAX_SLUG_LENGTH = 48;

/** `"Sand Offense ☀️ v2"` → `sand-offense-v2`; `team` when nothing usable is left. */
export function slugify(text: string): string {
  const slug = text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/-+$/g, '');
  return slug === '' ? 'team' : slug;
}

/** Download filename: `<team-name>-sixfold.png`. */
export function exportFilename(teamName: string): string {
  return `${slugify(teamName)}-sixfold.png`;
}

/** Keeps every node except those marked with `data-export-exclude`. */
export function exportFilter(node: Node): boolean {
  return !(node instanceof Element && node.hasAttribute(EXPORT_EXCLUDE_ATTR));
}

/** Resolves once fonts are loaded and every image inside `node` has decoded (or failed). */
export async function whenCardReady(node: HTMLElement): Promise<void> {
  await document.fonts.ready;
  const images = [...node.querySelectorAll('img')];
  await Promise.all(
    images.map(async (img) => {
      // A lazy image that never entered the viewport would never load: force it.
      if (img.loading === 'lazy') img.loading = 'eager';
      try {
        await img.decode();
      } catch {
        // A broken image falls back in the UI; the export proceeds without it.
      }
    }),
  );
}

const renderOptions = {
  width: CARD_WIDTH,
  height: CARD_HEIGHT,
  pixelRatio: EXPORT_PIXEL_RATIO,
  cacheBust: true,
  filter: exportFilter,
  // The card is scaled by its wrapper on screen; the clone must render at native size.
  style: { transform: 'none', margin: '0' },
} as const;

/** The card as a PNG data URL at 2× (2400×1260). */
export async function renderCardPng(node: HTMLElement): Promise<string> {
  await whenCardReady(node);
  return toPng(node, renderOptions);
}

/** The card as a PNG blob at 2×. */
export async function renderCardBlob(node: HTMLElement): Promise<Blob> {
  await whenCardReady(node);
  const blob = await toBlob(node, renderOptions);
  if (!blob) throw new Error('The browser could not encode the image.');
  return blob;
}

/** Trigger a download of `dataUrl` as `filename`. */
export function downloadDataUrl(dataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  link.rel = 'noopener';
  document.body.append(link);
  link.click();
  link.remove();
}

/** Whether images can be written to the clipboard in this browser. */
export function canCopyImage(): boolean {
  return (
    typeof ClipboardItem !== 'undefined' &&
    typeof navigator.clipboard !== 'undefined' &&
    typeof navigator.clipboard.write === 'function'
  );
}

/**
 * Copy the card to the clipboard as PNG. The blob is passed as a promise so Safari keeps the
 * user activation while the image renders.
 */
export async function copyCardImage(node: HTMLElement): Promise<void> {
  const item = new ClipboardItem({ 'image/png': renderCardBlob(node) });
  await navigator.clipboard.write([item]);
}

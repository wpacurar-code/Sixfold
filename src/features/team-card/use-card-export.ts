import { useState, type RefObject } from 'react';

import { toast } from '@/ui';

import {
  canCopyImage,
  copyCardImage,
  downloadDataUrl,
  exportFilename,
  renderCardPng,
} from './export';

export type CardExportTask = 'download' | 'copy';

export interface CardExport {
  /** The task in progress, if any. */
  readonly busy: CardExportTask | null;
  readonly canCopy: boolean;
  download: () => Promise<void>;
  copyImage: () => Promise<void>;
}

const message = (error: unknown) =>
  error instanceof Error && error.message !== '' ? error.message : 'Unknown error';

/**
 * PNG download / clipboard copy of the card behind `cardRef` (the ref given to `<TeamCard>`),
 * with progress and errors reported as toasts.
 */
export function useCardExport(
  cardRef: RefObject<HTMLElement | null>,
  teamName: string,
): CardExport {
  const [busy, setBusy] = useState<CardExportTask | null>(null);

  const run = async (task: CardExportTask, work: (node: HTMLElement) => Promise<string>) => {
    const node = cardRef.current;
    if (!node || busy) return;
    setBusy(task);
    const id = toast.loading(task === 'download' ? 'Rendering PNG…' : 'Copying image…');
    try {
      const done = await work(node);
      toast.success(done, { id });
    } catch (error) {
      console.error('[team-card] export failed', error);
      toast.error(task === 'download' ? 'Could not export the card' : 'Could not copy the image', {
        id,
        description: message(error),
      });
    } finally {
      setBusy(null);
    }
  };

  return {
    busy,
    canCopy: canCopyImage(),
    download: () =>
      run('download', async (node) => {
        const filename = exportFilename(teamName);
        downloadDataUrl(await renderCardPng(node), filename);
        return `Saved ${filename}`;
      }),
    copyImage: () =>
      run('copy', async (node) => {
        await copyCardImage(node);
        return 'Card image copied';
      }),
  };
}

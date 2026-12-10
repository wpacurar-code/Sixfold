import { useEffect, useRef, useState } from 'react';

import { COMMAND_PALETTE_EVENT } from '@/features/shell';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/ui';

import { PaletteBody, type PalettePage } from './palette-body';

/**
 * Ctrl+K command menu. Mounted once in the root layout; opens on the shell's
 * `COMMAND_PALETTE_EVENT` (the shell owns the shortcut and the top-bar trigger).
 *
 * The palette is opened by an event rather than a `DialogTrigger`, so it remembers what had
 * focus when it opened and puts focus back there on close (Radix would otherwise drop it on
 * `<body>`), unless the chosen command moves focus itself (e.g. "Rename team").
 */
export function CommandPalette() {
  const [open, setOpenState] = useState(false);
  const [page, setPage] = useState<PalettePage>('root');
  const openRef = useRef(false);
  /** The element to give focus back to: usually the top-bar trigger, or the page. */
  const returnFocusRef = useRef<HTMLElement | null>(null);
  /** Runs once the dialog has closed, in place of restoring focus. */
  const afterCloseRef = useRef<(() => void) | null>(null);

  const setOpen = (next: boolean) => {
    openRef.current = next;
    setOpenState(next);
  };

  useEffect(() => {
    const onOpen = () => {
      if (!openRef.current) {
        const active = document.activeElement;
        returnFocusRef.current = active instanceof HTMLElement ? active : null;
      }
      openRef.current = true;
      setPage('root');
      setOpenState(true);
    };
    window.addEventListener(COMMAND_PALETTE_EVENT, onOpen);
    return () => {
      window.removeEventListener(COMMAND_PALETTE_EVENT, onOpen);
    };
  }, []);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        showClose={false}
        onEscapeKeyDown={(event) => {
          // Escape steps back out of a sub-page before it closes the palette.
          if (page !== 'root') {
            event.preventDefault();
            setPage('root');
          }
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          const after = afterCloseRef.current;
          const target = returnFocusRef.current;
          afterCloseRef.current = null;
          returnFocusRef.current = null;
          if (after) after();
          else if (target?.isConnected) target.focus({ preventScroll: true });
        }}
        className="top-[12vh] flex max-h-[min(36rem,calc(100dvh-24vh))] max-w-[640px] translate-y-0 flex-col gap-0 overflow-hidden p-0 [--fx-scale:0.98] [--fx-y:12px]"
      >
        <DialogTitle className="sr-only">Command palette</DialogTitle>
        <DialogDescription className="sr-only">
          Search Pokémon to add, jump between pages, or run a command.
        </DialogDescription>
        <PaletteBody
          page={page}
          onPageChange={setPage}
          onClose={(after) => {
            afterCloseRef.current = after ?? null;
            setOpen(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

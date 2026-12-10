import { ChevronUpIcon } from 'lucide-react';
import { useState } from 'react';
import { createPortal } from 'react-dom';

import { MAX_TEAM_SIZE, resolvePokemon } from '@/domain';
import { useCurrentTeam } from '@/features/teams';
import { Sheet, SheetContent, SheetDescription, SheetTitle, Sprite } from '@/ui';

import { DockPanel } from './dock-panel';

/**
 * Phones and tablets: a fixed bottom bar of six round avatars that opens the full dock in a
 * bottom sheet. Portalled to `<body>` so no ancestor (transforms, `display: none` columns) can
 * break its fixed positioning. Pages should keep ~88px of bottom padding below this breakpoint.
 */
export function MobileDock() {
  const { team, ctx } = useCurrentTeam();
  const [open, setOpen] = useState(false);
  const count = team.members.length;

  const bar = (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-subtle bg-bg/90 px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Open team, ${String(count)} of ${String(MAX_TEAM_SIZE)} Pokémon`}
        onClick={() => {
          setOpen(true);
        }}
        className="mx-auto flex w-full max-w-xl cursor-pointer items-center gap-3 rounded-xl border border-subtle bg-surface px-2.5 py-2 text-left shadow-overlay"
      >
        <span aria-hidden className="flex flex-1 items-center gap-1.5">
          {Array.from({ length: MAX_TEAM_SIZE }, (_, i) => {
            const member = team.members[i];
            const entry = member && ctx.data.pokemon.get(member.pokemonId);
            if (!member || !entry) {
              return (
                <span
                  key={`empty-${String(i)}`}
                  aria-hidden
                  className="size-10 shrink-0 rounded-full border border-dashed border-strong"
                />
              );
            }
            const type = resolvePokemon(entry, ctx.game).types[0];
            return (
              <span
                key={member.uid}
                data-type={type}
                className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-type-soft ring-2 ring-type/60 ring-offset-1 ring-offset-surface"
              >
                <Sprite pokemonId={member.pokemonId} shiny={member.shiny} alt="" size={40} />
              </span>
            );
          })}
        </span>
        <span aria-hidden className="flex shrink-0 items-center gap-1 text-sm">
          <span className="numeric font-medium text-fg">
            {count}
            <span className="text-faint">/{MAX_TEAM_SIZE}</span>
          </span>
          <ChevronUpIcon aria-hidden className="size-4 text-muted" />
        </span>
      </button>
    </div>
  );

  return (
    <>
      {createPortal(bar, document.body)}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="flex h-[85dvh] flex-col gap-0 px-4 pt-7">
          <SheetTitle className="sr-only">Your team</SheetTitle>
          <SheetDescription className="sr-only">
            Reorder, edit or remove the Pokémon on {team.name}.
          </SheetDescription>
          <DockPanel
            variant="sheet"
            className="min-h-0 flex-1"
            onNavigate={() => {
              setOpen(false);
            }}
          />
        </SheetContent>
      </Sheet>
    </>
  );
}

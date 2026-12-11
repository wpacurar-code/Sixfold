import { CommandIcon, EllipsisIcon, MoonIcon, Redo2Icon, SunIcon, Undo2Icon } from 'lucide-react';

import { useTeamHistory } from '@/features/teams';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
  IconButton,
  setTheme,
  useTheme,
} from '@/ui';

import { MOD_KEY, openCommandPalette } from './commands';

/**
 * The small-screen "More actions" menu: undo, redo, theme and the command palette. Loaded on
 * demand by `TopBarActions` (it brings the whole menu stack: focus scope, scroll lock, roving
 * focus), so `defaultOpen` lets a click on the placeholder trigger open it once it arrives.
 */
export function MoreActionsMenu({ defaultOpen = false }: { defaultOpen?: boolean }) {
  const { canUndo, canRedo, undo, redo } = useTeamHistory();
  const theme = useTheme();
  const nextTheme = theme === 'dark' ? 'light' : 'dark';

  return (
    <DropdownMenu defaultOpen={defaultOpen}>
      <DropdownMenuTrigger asChild>
        <IconButton
          label="More actions"
          icon={<EllipsisIcon />}
          size="sm"
          tooltipSide="bottom"
          className="sm:hidden"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem disabled={!canUndo} onSelect={undo}>
          <Undo2Icon aria-hidden />
          Undo
          <DropdownMenuShortcut>{MOD_KEY} Z</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!canRedo} onSelect={redo}>
          <Redo2Icon aria-hidden />
          Redo
          <DropdownMenuShortcut>{MOD_KEY} ⇧ Z</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => {
            setTheme(nextTheme);
          }}
        >
          {theme === 'dark' ? <SunIcon aria-hidden /> : <MoonIcon aria-hidden />}
          {`Switch to ${nextTheme} theme`}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={openCommandPalette}>
          <CommandIcon aria-hidden />
          Command palette
          <DropdownMenuShortcut>{MOD_KEY} K</DropdownMenuShortcut>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

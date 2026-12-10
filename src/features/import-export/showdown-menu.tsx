import {
  ChevronDownIcon,
  ClipboardCopyIcon,
  ExternalLinkIcon,
  FileInputIcon,
  FileTextIcon,
} from 'lucide-react';

import type { GameContext, Team } from '@/domain';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  type ButtonProps,
} from '@/ui';

import { copyShowdownText } from './copy';
import { openShowdownExport, openShowdownImport } from './team-dialogs-store';

export interface ShowdownMenuProps {
  team: Team;
  ctx: GameContext;
  size?: ButtonProps['size'];
  className?: string;
}

/** Showdown import/export actions in one menu button. Needs a mounted `<TeamDialogs />`. */
export function ShowdownMenu({ team, ctx, size = 'sm', className }: ShowdownMenuProps) {
  const empty = team.members.length === 0;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size={size} className={className}>
          <FileTextIcon aria-hidden />
          Showdown
          <ChevronDownIcon aria-hidden className="-mr-1 text-muted" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        <DropdownMenuLabel>Pokémon Showdown</DropdownMenuLabel>
        <DropdownMenuItem
          onSelect={() => {
            openShowdownImport(team.id);
          }}
        >
          <FileInputIcon aria-hidden />
          Import from text…
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={empty}
          onSelect={() => {
            openShowdownExport(team.id);
          }}
        >
          <FileTextIcon aria-hidden />
          Export as text…
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={empty} onSelect={() => void copyShowdownText(team, ctx)}>
          <ClipboardCopyIcon aria-hidden />
          Copy Showdown text
        </DropdownMenuItem>
        <DropdownMenuItem disabled={empty} onSelect={() => void copyShowdownText(team, ctx, true)}>
          <ExternalLinkIcon aria-hidden />
          Open in Showdown (copies text)
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

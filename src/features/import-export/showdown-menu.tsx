import { ChevronDownIcon, FileInputIcon, FileTextIcon } from 'lucide-react';

import type { Team } from '@/domain';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  type ButtonProps,
} from '@/ui';

import { openShowdownExport, openShowdownImport } from './team-dialogs-store';

export interface ShowdownMenuProps {
  team: Team;
  size?: ButtonProps['size'];
  className?: string;
}

/** Showdown import/export actions in one menu button. Needs a mounted `<TeamDialogs />`. */
export function ShowdownMenu({ team, size = 'sm', className }: ShowdownMenuProps) {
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
          disabled={team.members.length === 0}
          onSelect={() => {
            openShowdownExport(team.id);
          }}
        >
          <FileTextIcon aria-hidden />
          Export as text…
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

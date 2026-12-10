import { Command } from 'cmdk';
import { SearchIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import type { PokemonEntry } from '@/data/schema';
import { dexNumber, resolvePokemon, type GameContext } from '@/domain';
import { cn } from '@/lib/cn';
import { DexNumber, Kbd, Sprite, TypeBadge } from '@/ui';

import type { PaletteCommand, ShortcutKey } from './registry';

const isMac = typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test(navigator.platform);

function keyLabel(key: ShortcutKey): string {
  if (key === 'Mod') return isMac ? '⌘' : 'Ctrl';
  if (key === 'Shift') return isMac ? '⇧' : 'Shift';
  return key;
}

export function Keys({ keys, className }: { keys: readonly ShortcutKey[]; className?: string }) {
  return (
    <span className={cn('inline-flex shrink-0 gap-0.5', className)}>
      {keys.map((key) => (
        <Kbd key={key}>{keyLabel(key)}</Kbd>
      ))}
    </span>
  );
}

/**
 * Row look: cmdk marks the active row `data-selected="true"`; it gets the raised surface and an
 * accent rail so it reads at a glance in both themes.
 */
const rowClass =
  'group relative flex cursor-pointer items-center gap-3 rounded-md px-3 text-base text-fg outline-none select-none before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-accent before:opacity-0 before:transition-opacity before:duration-120 data-[disabled=true]:cursor-not-allowed data-[disabled=true]:opacity-45 data-[selected=true]:bg-surface-2 data-[selected=true]:before:opacity-100';

const iconClass =
  'size-4 shrink-0 text-muted transition-colors duration-120 group-data-[selected=true]:text-fg';

export function CommandRow({
  command,
  value,
  onSelect,
}: {
  command: PaletteCommand;
  /** cmdk value; defaults to the command id (recents prefix theirs to stay unique). */
  value?: string;
  onSelect: (command: PaletteCommand) => void;
}) {
  const Icon = command.icon;
  return (
    <Command.Item
      value={value ?? command.id}
      disabled={command.disabled}
      onSelect={() => {
        onSelect(command);
      }}
      className={cn(rowClass, 'h-10')}
    >
      <Icon aria-hidden className={iconClass} />
      <span className="min-w-0 flex-1 truncate">{command.label}</span>
      {command.hint !== undefined && (
        <span className="shrink-0 truncate text-sm text-faint">{command.hint}</span>
      )}
      {command.shortcut.length > 0 && <Keys keys={command.shortcut} />}
    </Command.Item>
  );
}

export function PokemonRow({
  entry,
  ctx,
  value,
  onSelect,
}: {
  entry: PokemonEntry;
  ctx: GameContext;
  value: string;
  onSelect: (entry: PokemonEntry) => void;
}) {
  const { types } = resolvePokemon(entry, ctx.game);
  const { number } = dexNumber(entry, ctx);
  return (
    <Command.Item
      value={value}
      onSelect={() => {
        onSelect(entry);
      }}
      className={cn(rowClass, 'h-12 pl-2')}
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-sm bg-surface-2 transition-colors duration-120 group-data-[selected=true]:bg-surface">
        <Sprite pokemonId={entry.id} alt="" size={32} />
      </span>
      <span className="min-w-0 truncate font-medium">{entry.displayName}</span>
      <span className="flex shrink-0 gap-1">
        {types.map((type) => (
          <TypeBadge key={type} type={type} size="sm" />
        ))}
      </span>
      <span className="flex-1" />
      <DexNumber value={number} className="shrink-0 text-sm text-faint" />
    </Command.Item>
  );
}

export function SearchInBuildRow({ query, onSelect }: { query: string; onSelect: () => void }) {
  return (
    <Command.Item value="pokemon-search" onSelect={onSelect} className={cn(rowClass, 'h-10')}>
      <SearchIcon aria-hidden className={iconClass} />
      <span className="min-w-0 flex-1 truncate text-muted group-data-[selected=true]:text-fg">
        Search “{query}” in Build
      </span>
      <Keys keys={['Shift', '↵']} className="opacity-70" />
    </Command.Item>
  );
}

/** One `key label` hint in the footer. */
export function FooterHint({
  keys,
  children,
}: {
  keys: readonly ShortcutKey[];
  children: ReactNode;
}) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap">
      <Keys keys={keys} />
      <span>{children}</span>
    </span>
  );
}

/** Group heading styles for cmdk's `[cmdk-group-heading]`. */
export const groupClass =
  '[&_[cmdk-group-heading]]:flex [&_[cmdk-group-heading]]:items-center [&_[cmdk-group-heading]]:justify-between [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:text-2xs [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:tracking-[0.08em] [&_[cmdk-group-heading]]:text-faint [&_[cmdk-group-heading]]:uppercase';

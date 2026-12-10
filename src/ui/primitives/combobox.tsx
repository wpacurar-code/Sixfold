import { Command } from 'cmdk';
import { CheckIcon, ChevronsUpDownIcon, SearchIcon } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';

import { cn } from '@/lib/cn';

import { Popover, PopoverContent, PopoverTrigger } from './popover';
import { cmdkListItemState, fieldBase, listItem } from './styles';

export interface ComboboxItemState {
  /** The item is the current value. */
  selected: boolean;
}

export interface ComboboxProps<T> {
  items: readonly T[];
  /** The selected item (controlled). */
  value: T | null;
  onValueChange: (item: T) => void;
  /** Stable unique key per item. */
  getKey: (item: T) => string;
  /** Plain-text label: shown by default and used for filtering. */
  getLabel: (item: T) => string;
  /** Extra search terms (e.g. a move's type), matched alongside the label. */
  getKeywords?: (item: T) => readonly string[];
  /** Custom row content; defaults to the label. */
  renderItem?: (item: T, state: ComboboxItemState) => ReactNode;
  /** Custom trigger content for the selected item; defaults to the label. */
  renderValue?: (item: T) => ReactNode;
  /** Trigger text when nothing is selected. */
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: ReactNode;
  /** Accessible name when no visible `<Label htmlFor={id}>` is used. */
  'aria-label'?: string;
  id?: string;
  disabled?: boolean;
  className?: string;
  contentClassName?: string;
}

/**
 * Searchable single-select: a trigger button opening a cmdk list in a popover. Type to filter,
 * arrow keys to move, Enter to choose, Escape to close (focus returns to the trigger).
 */
export function Combobox<T>({
  items,
  value,
  onValueChange,
  getKey,
  getLabel,
  getKeywords,
  renderItem,
  renderValue,
  placeholder = 'Select…',
  searchPlaceholder = 'Search…',
  emptyMessage = 'No results.',
  'aria-label': ariaLabel,
  id,
  disabled = false,
  className,
  contentClassName,
}: ComboboxProps<T>) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const selectedKey = value === null ? null : getKey(value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-haspopup="listbox"
          aria-label={ariaLabel}
          id={id}
          disabled={disabled}
          className={cn(
            fieldBase,
            'flex h-9 cursor-pointer items-center justify-between gap-2 px-3 text-left',
            className,
          )}
        >
          <span className={cn('flex min-w-0 items-center gap-2 truncate', !value && 'text-faint')}>
            {value === null ? placeholder : (renderValue ?? getLabel)(value)}
          </span>
          <ChevronsUpDownIcon aria-hidden className="size-4 shrink-0 text-muted" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        className={cn('w-(--radix-popover-trigger-width) min-w-60 p-0', contentClassName)}
      >
        <Command loop className="flex flex-col">
          <div className="flex items-center gap-2 border-b border-subtle px-3">
            <SearchIcon aria-hidden className="size-4 shrink-0 text-faint" />
            <Command.Input
              placeholder={searchPlaceholder}
              className="h-10 w-full bg-transparent text-base text-fg outline-none placeholder:text-faint"
            />
          </div>
          <Command.List id={listId} className="max-h-72 scroll-py-1 overflow-y-auto p-1">
            <Command.Empty className="px-2 py-6 text-center text-sm text-muted">
              {emptyMessage}
            </Command.Empty>
            {items.map((item) => {
              const key = getKey(item);
              const selected = key === selectedKey;
              return (
                <Command.Item
                  key={key}
                  value={key}
                  keywords={[getLabel(item), ...(getKeywords?.(item) ?? [])]}
                  onSelect={() => {
                    onValueChange(item);
                    setOpen(false);
                  }}
                  className={cn(listItem, cmdkListItemState, 'cursor-pointer pr-8')}
                >
                  {renderItem ? renderItem(item, { selected }) : getLabel(item)}
                  {selected && (
                    <CheckIcon aria-hidden className="absolute right-2 text-accent-text" />
                  )}
                </Command.Item>
              );
            })}
          </Command.List>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

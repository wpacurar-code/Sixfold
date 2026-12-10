/**
 * Searchable picker used by the item and move fields. Like the design system's `Combobox`, but
 * with what those fields need: grouped rows, disabled rows, a header slot inside the popover
 * (sort controls, column headings) and substring scoring instead of cmdk's fuzzy matching, so
 * searching long effect texts stays precise.
 *
 * The list only mounts while the popover is open, and the option arrays it renders are memoised
 * by the callers, so 300+ rows stay responsive.
 */
import { Command } from 'cmdk';
import { CheckIcon, ChevronsUpDownIcon, SearchIcon } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';

import { cn } from '@/lib/cn';
import { Popover, PopoverContent, PopoverTrigger } from '@/ui';

import { scoreMatch } from './search';

export interface PickerGroup<T> {
  readonly id: string;
  /** Visible group heading; omit for a flat list. */
  readonly label?: string;
  readonly items: readonly T[];
}

export interface PickerRowState {
  readonly selected: boolean;
  readonly disabled: boolean;
}

export interface PickerProps<T> {
  readonly groups: readonly PickerGroup<T>[];
  readonly selectedKey: string | null;
  readonly onSelect: (item: T) => void;
  readonly getKey: (item: T) => string;
  /** Primary search text (ranked highest). */
  readonly getName: (item: T) => string;
  /** Secondary search terms, e.g. type, category or effect. */
  readonly getKeywords?: (item: T) => readonly string[];
  readonly isDisabled?: (item: T) => boolean;
  readonly renderRow: (item: T, state: PickerRowState) => ReactNode;
  /** Trigger content (the current value or a placeholder). */
  readonly children: ReactNode;
  /** Accessible name of the trigger, e.g. "Move 1: Earthquake". */
  readonly 'aria-label': string;
  readonly 'aria-describedby'?: string | undefined;
  readonly invalid?: boolean;
  readonly id?: string | undefined;
  /** Accessible name of the search field, e.g. "Search items". */
  readonly searchLabel: string;
  /** Accessible name of the option list, e.g. "Items". */
  readonly listLabel: string;
  readonly searchPlaceholder?: string;
  readonly emptyMessage?: ReactNode;
  /** Rendered between the search field and the list. */
  readonly header?: ReactNode;
  readonly className?: string;
  readonly contentClassName?: string;
}

const filterRow = (_value: string, search: string, keywords?: string[]): number => {
  const [name = '', ...extra] = keywords ?? [];
  return scoreMatch(search, name, extra);
};

export function Picker<T>({
  groups,
  selectedKey,
  onSelect,
  getKey,
  getName,
  getKeywords,
  isDisabled,
  renderRow,
  children,
  'aria-label': ariaLabel,
  'aria-describedby': describedBy,
  invalid = false,
  id,
  searchLabel,
  listLabel,
  searchPlaceholder = 'Search…',
  emptyMessage = 'No matches.',
  header,
  className,
  contentClassName,
}: PickerProps<T>) {
  const [open, setOpen] = useState(false);
  const listId = useId();

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          id={id}
          aria-label={ariaLabel}
          aria-describedby={describedBy}
          aria-expanded={open}
          aria-controls={listId}
          aria-haspopup="listbox"
          aria-invalid={invalid || undefined}
          className={cn(
            'group/picker flex min-h-10 w-full min-w-0 cursor-pointer items-center gap-2 rounded-md border border-strong bg-surface px-2.5 text-left text-base text-fg transition-[border-color,background-color,box-shadow] duration-120 ease-standard hover:border-faint aria-expanded:border-faint aria-invalid:border-danger',
            className,
          )}
        >
          <span className="flex min-w-0 flex-1 items-center gap-2">{children}</span>
          <ChevronsUpDownIcon aria-hidden className="size-4 shrink-0 text-faint" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className={cn('w-(--radix-popover-trigger-width) min-w-72 p-0', contentClassName)}
      >
        <Command loop filter={filterRow} label={searchLabel} className="flex flex-col">
          <div className="flex items-center gap-2 border-b border-subtle px-3">
            <SearchIcon aria-hidden className="size-4 shrink-0 text-faint" />
            <Command.Input
              placeholder={searchPlaceholder}
              className="h-10 w-full bg-transparent text-base text-fg outline-none placeholder:text-faint"
            />
          </div>
          {header}
          <Command.List
            id={listId}
            label={listLabel}
            className="max-h-80 scroll-py-1 overflow-y-auto p-1"
          >
            <Command.Empty className="px-2 py-6 text-center text-sm text-muted">
              {emptyMessage}
            </Command.Empty>
            {groups.map((group) => (
              <Command.Group
                key={group.id}
                heading={group.label}
                className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pt-2.5 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:section-label"
              >
                {group.items.map((item) => {
                  const key = getKey(item);
                  const selected = key === selectedKey;
                  const disabled = isDisabled?.(item) ?? false;
                  return (
                    <Command.Item
                      key={key}
                      value={key}
                      keywords={[getName(item), ...(getKeywords?.(item) ?? [])]}
                      disabled={disabled}
                      onSelect={() => {
                        onSelect(item);
                        setOpen(false);
                      }}
                      className="relative flex cursor-pointer items-center gap-2 rounded-sm py-1.5 pr-7 pl-2 text-base outline-none select-none data-[disabled=true]:cursor-not-allowed data-[disabled=true]:opacity-45 data-[selected=true]:bg-surface-2"
                    >
                      {renderRow(item, { selected, disabled })}
                      {selected && (
                        <CheckIcon
                          aria-hidden
                          className="absolute right-2 size-4 shrink-0 text-accent-text"
                        />
                      )}
                    </Command.Item>
                  );
                })}
              </Command.Group>
            ))}
          </Command.List>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

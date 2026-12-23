import { SearchIcon, XIcon } from 'lucide-react';
import { memo, useEffect, useState } from 'react';

import { cn } from '@/lib/cn';
import { Input } from '@/ui';

import { MAX_QUERY_LENGTH } from './search-schema';
import { POKEDEX_SEARCH_ID } from '@/features/team-dock';

export const SEARCH_DEBOUNCE_MS = 150;

const toQuery = (text: string): string | undefined => {
  const trimmed = text.trim();
  return trimmed === '' ? undefined : trimmed;
};

export interface SearchFieldProps {
  /** The query in the URL. */
  readonly value: string | undefined;
  /** Called (debounced) with the new query; `undefined` clears it. */
  readonly onCommit: (value: string | undefined) => void;
  readonly className?: string;
}

/**
 * Name or number search. Typing updates local state immediately and the URL after a short
 * pause; a URL change from elsewhere (Clear all, back/forward) replaces the text.
 */
export const SearchField = memo(function SearchField({
  value,
  onCommit,
  className,
}: SearchFieldProps) {
  const [text, setText] = useState(value ?? '');
  // The last value this field wrote, and the last URL value seen: a URL change that is not our
  // own commit came from elsewhere and replaces the text (React's "adjust state on prop change").
  const [committed, setCommitted] = useState(value);
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    if (value !== committed) {
      setCommitted(value);
      setText(value ?? '');
    }
  }

  useEffect(() => {
    const next = toQuery(text);
    if (next === value) return;
    const timer = setTimeout(() => {
      setCommitted(next);
      onCommit(next);
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [text, value, onCommit]);

  return (
    <div className={cn('relative', className)}>
      <SearchIcon
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint"
      />
      <Input
        id={POKEDEX_SEARCH_ID}
        type="search"
        aria-label="Search Pokémon by name or number"
        placeholder="Search name or #number"
        autoComplete="off"
        spellCheck={false}
        maxLength={MAX_QUERY_LENGTH}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && text !== '') {
            event.preventDefault();
            setText('');
          }
        }}
        className="pr-9 pl-9 [&::-webkit-search-cancel-button]:hidden"
      />
      {text !== '' && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            setText('');
          }}
          className="absolute top-1/2 right-1.5 grid size-6 -translate-y-1/2 cursor-pointer place-items-center rounded-sm text-muted hover:bg-surface-2 hover:text-fg"
        >
          <XIcon aria-hidden className="size-3.5" />
        </button>
      )}
    </div>
  );
});

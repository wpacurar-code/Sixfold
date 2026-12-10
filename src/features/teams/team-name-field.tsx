import { PencilIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { cn } from '@/lib/cn';

import { MAX_TEAM_NAME_LENGTH } from './store';

export interface TeamNameFieldProps {
  name: string;
  onRename: (name: string) => void;
  className?: string;
}

/**
 * The team name as quiet text that turns into an input on click. Enter or blur saves, Escape
 * cancels. Empty names are ignored by the store, so the old name comes back.
 */
export function TeamNameField({ name, onRename, className }: TeamNameFieldProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const editing = draft !== null;

  useEffect(() => {
    if (!editing) return;
    inputRef.current?.focus();
    inputRef.current?.select();
  }, [editing]);

  const commit = () => {
    if (draft !== null && draft !== name) onRename(draft);
    setDraft(null);
  };

  if (editing) {
    return (
      <input
        ref={inputRef}
        aria-label="Team name"
        data-team-name-field
        value={draft}
        maxLength={MAX_TEAM_NAME_LENGTH}
        onChange={(event) => {
          setDraft(event.target.value);
        }}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            commit();
          } else if (event.key === 'Escape') {
            event.preventDefault();
            setDraft(null);
          }
        }}
        className={cn(
          'h-8 w-full min-w-0 rounded-md border border-strong bg-surface px-2 text-base font-medium text-fg',
          className,
        )}
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        setDraft(name);
      }}
      title="Rename team"
      data-team-name-field
      className={cn(
        'group inline-flex h-8 max-w-full min-w-0 cursor-text items-center gap-1.5 rounded-md px-2 text-base font-medium text-fg transition-colors duration-120 ease-standard hover:bg-surface-2',
        className,
      )}
    >
      <span className="truncate">{name}</span>
      <span className="sr-only">, rename team</span>
      <PencilIcon
        aria-hidden
        className="size-3.5 shrink-0 text-faint opacity-0 transition-opacity duration-120 group-hover:opacity-100 group-focus-visible:opacity-100"
      />
    </button>
  );
}

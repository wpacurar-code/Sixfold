import { CheckIcon } from 'lucide-react';
import { useId } from 'react';

import { TYPE_SLUGS, type TeraType } from '@/data/schema';
import { cn } from '@/lib/cn';
import { typeLabel } from '@/ui';

import { FieldIssues } from './field-issues';
import type { EditorFieldProps } from './types';

const TERA_TYPES: readonly TeraType[] = [...TYPE_SLUGS, 'stellar'];

/** Stellar has no type hue of its own: a conic blend of type hues stands in for it. */
const STELLAR_FILL =
  'bg-[conic-gradient(from_200deg,var(--type-water),var(--type-grass),var(--type-electric),var(--type-fire),var(--type-psychic),var(--type-dragon),var(--type-water))]';

const label = (type: TeraType) => (type === 'stellar' ? 'Stellar' : typeLabel(type));

/** Tera type as an 18-type grid plus Stellar (single choice, native radios). */
export function TeraPicker({ member, onChange, issues }: EditorFieldProps) {
  const name = useId();
  const fieldIssues = issues.filter((i) => i.field === 'teraType');

  return (
    <fieldset className="flex flex-col">
      <legend className="mb-2 section-label">Tera type</legend>
      <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
        {TERA_TYPES.map((type) => {
          const checked = member.teraType === type;
          const stellar = type === 'stellar';
          return (
            <label
              key={type}
              {...(stellar ? {} : { 'data-type': type })}
              className={cn(
                'relative flex h-9 cursor-pointer items-center gap-1.5 overflow-hidden rounded-md border px-2 text-xs font-semibold tracking-[0.06em] uppercase transition-[background-color,border-color,color] duration-120 ease-standard',
                'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus',
                stellar
                  ? 'border-subtle bg-surface text-fg hover:border-strong'
                  : 'border-transparent bg-type-soft text-type-ink hover:border-type',
                checked && !stellar && 'border-type bg-type text-type-fg',
                checked && stellar && 'border-fg',
                stellar && 'col-span-3 justify-center sm:col-span-6',
              )}
            >
              <input
                type="radio"
                name={name}
                value={type}
                className="sr-only"
                checked={checked}
                onChange={() => {
                  onChange({ teraType: type });
                }}
              />
              {stellar ? (
                <span aria-hidden className={cn('size-3.5 shrink-0 rounded-full', STELLAR_FILL)} />
              ) : (
                <span
                  aria-hidden
                  className={cn('size-2 shrink-0 rounded-full', checked ? 'bg-type-fg' : 'bg-type')}
                />
              )}
              <span className="truncate">{label(type)}</span>
              {checked && <CheckIcon aria-hidden className="ml-auto size-3.5 shrink-0" />}
            </label>
          );
        })}
      </div>
      <FieldIssues issues={fieldIssues} className="mt-2" />
    </fieldset>
  );
}

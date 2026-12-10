import { useId } from 'react';

import type { Ability, PokemonEntry } from '@/data/schema';
import { resolvePokemon } from '@/domain';
import { cn } from '@/lib/cn';
import { Badge } from '@/ui';

import { FieldIssues } from './field-issues';
import type { EditorFieldProps } from './types';

export interface AbilityPickerProps extends EditorFieldProps {
  readonly entry: PokemonEntry;
}

type Slot = 'primary' | 'secondary' | 'hidden';

/** The Pokémon's ability slots in this game, deduplicated (some species repeat an ability). */
function abilityChoices(entry: PokemonEntry, ctx: EditorFieldProps['ctx']) {
  const slots = resolvePokemon(entry, ctx.game).abilities;
  const seen = new Set<number>();
  const choices: { slot: Slot; ability: Ability }[] = [];
  for (const slot of ['primary', 'secondary', 'hidden'] as const) {
    const id = slots[slot];
    const ability = id === null ? undefined : ctx.data.abilities.get(id);
    if (!ability || seen.has(ability.id)) continue;
    seen.add(ability.id);
    choices.push({ slot, ability });
  }
  return choices;
}

/** Radio cards for each ability slot, with the ability's short effect. */
export function AbilityPicker({ member, ctx, onChange, issues, entry }: AbilityPickerProps) {
  const name = useId();
  const issuesId = useId();
  const choices = abilityChoices(entry, ctx);
  const fieldIssues = issues.filter((i) => i.field === 'ability');

  return (
    <fieldset
      className="flex flex-col"
      aria-describedby={fieldIssues.length > 0 ? issuesId : undefined}
    >
      <legend className="mb-2 section-label">Ability</legend>
      {choices.length === 0 ? (
        <p className="text-sm text-muted">No ability data for {entry.displayName}.</p>
      ) : (
        <div
          className={cn(
            'grid gap-2',
            choices.length > 1 && 'sm:grid-cols-2',
            choices.length > 2 && 'md:grid-cols-3',
          )}
        >
          {choices.map(({ slot, ability }) => (
            <label
              key={ability.id}
              className={cn(
                'group relative flex cursor-pointer flex-col gap-1 rounded-lg border border-subtle bg-surface p-3 transition-colors duration-120 ease-standard hover:border-strong',
                'has-checked:border-accent has-checked:bg-accent-soft has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus',
              )}
            >
              <input
                type="radio"
                name={name}
                value={ability.id}
                className="sr-only"
                checked={member.abilityId === ability.id}
                onChange={() => {
                  onChange({ abilityId: ability.id });
                }}
              />
              <span className="flex items-center gap-2">
                <span
                  aria-hidden
                  className="size-3.5 shrink-0 rounded-full border border-strong bg-surface transition-[border-width,border-color] duration-120 group-has-checked:border-4 group-has-checked:border-accent"
                />
                <span className="truncate text-base font-medium text-fg">{ability.name}</span>
                {slot === 'hidden' && (
                  <Badge variant="outline" className="ml-auto">
                    Hidden
                  </Badge>
                )}
              </span>
              <span className="line-clamp-3 pl-5.5 text-xs text-muted">
                {ability.shortEffect || 'No description.'}
              </span>
            </label>
          ))}
        </div>
      )}
      <FieldIssues id={issuesId} issues={fieldIssues} className="mt-2" />
    </fieldset>
  );
}

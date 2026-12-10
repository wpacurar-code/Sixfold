import { useId } from 'react';

import type { BattleForm, PokemonEntry } from '@/data/schema';
import { availableBattleForms } from '@/domain';
import { cn } from '@/lib/cn';
import { Sprite } from '@/ui';

import { ItemSprite } from './item-sprite';
import type { EditorFieldProps } from './types';

const KIND_LABEL: Readonly<Record<BattleForm['kind'], string>> = {
  mega: 'Mega Evolution',
  primal: 'Primal Reversion',
  gmax: 'Gigantamax',
  battle: 'Battle form',
};

export interface BattleFormPickerProps extends EditorFieldProps {
  readonly entry: PokemonEntry;
}

/**
 * Base form vs. the battle forms the game allows (Mega, Primal, Gigantamax), as radio cards.
 * Choosing a form that needs an item also equips it when the game has held items.
 */
export function BattleFormPicker({ member, ctx, onChange, entry }: BattleFormPickerProps) {
  const name = useId();
  const forms = availableBattleForms(entry, ctx.game);
  if (forms.length === 0) return null;
  const { heldItems } = ctx.game.features;

  const options = [
    { id: null, form: null, entry },
    ...forms.flatMap((form) => {
      const formEntry = ctx.data.pokemon.get(form.pokemonId);
      return formEntry ? [{ id: form.pokemonId, form, entry: formEntry }] : [];
    }),
  ];

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 section-label">Battle form</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((option) => {
          const item =
            option.form?.itemId == null ? undefined : ctx.data.items.get(option.form.itemId);
          const checked = member.battleFormId === option.id;
          return (
            <label
              key={option.id ?? 'base'}
              className={cn(
                'group relative flex cursor-pointer items-center gap-2.5 rounded-lg border border-subtle bg-surface p-2 pr-3 transition-colors duration-120 ease-standard hover:border-strong',
                'has-checked:border-accent has-checked:bg-accent-soft has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus',
              )}
            >
              <input
                type="radio"
                name={name}
                className="sr-only"
                checked={checked}
                onChange={() => {
                  const patch =
                    option.form?.itemId != null && heldItems
                      ? { battleFormId: option.id, itemId: option.form.itemId }
                      : { battleFormId: option.id };
                  onChange(patch);
                }}
              />
              <Sprite
                pokemonId={option.entry.id}
                alt=""
                size={40}
                shiny={member.shiny}
                className="rounded-md bg-surface-2"
              />
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-sm font-medium text-fg">
                  {option.form ? option.entry.displayName : 'Base form'}
                </span>
                <span className="flex items-center gap-1 truncate text-xs text-muted">
                  {option.form === null ? (
                    'No transformation'
                  ) : item ? (
                    <>
                      <ItemSprite item={item} size={16} decorative />
                      Needs {item.name}
                    </>
                  ) : (
                    KIND_LABEL[option.form.kind]
                  )}
                </span>
              </span>
              <span
                aria-hidden
                className="ml-auto size-3.5 shrink-0 rounded-full border border-strong bg-surface group-has-checked:border-4 group-has-checked:border-accent"
              />
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

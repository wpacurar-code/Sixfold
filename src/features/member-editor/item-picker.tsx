import { XIcon } from 'lucide-react';
import { useId, useMemo } from 'react';

import type { Item, PokemonEntry } from '@/data/schema';
import { availableBattleForms } from '@/domain';
import { IconButton, Label } from '@/ui';

import { FieldIssues } from './field-issues';
import { ItemSprite } from './item-sprite';
import { gameItems, groupItems, ITEM_CATEGORY_LABELS } from './items';
import { Picker } from './picker';
import type { EditorFieldProps } from './types';

export interface ItemPickerProps extends EditorFieldProps {
  readonly entry: PokemonEntry;
}

const itemKey = (item: Item) => String(item.id);
const itemName = (item: Item) => item.name;
const itemKeywords = (item: Item) => [ITEM_CATEGORY_LABELS[item.category], item.shortEffect];

/** Held-item combobox: sprites, category groups, this Pokémon's stones first, a clear button. */
export function ItemPicker({ member, ctx, onChange, issues, entry }: ItemPickerProps) {
  const id = useId();
  const issuesId = useId();
  const items = gameItems(ctx);
  const fieldIssues = issues.filter((i) => i.field === 'item');

  const groups = useMemo(() => {
    const forms = availableBattleForms(entry, ctx.game).toSorted(
      (a, b) =>
        Number(b.pokemonId === member.battleFormId) - Number(a.pokemonId === member.battleFormId),
    );
    const featured = forms.flatMap((form) => (form.itemId === null ? [] : [form.itemId]));
    return groupItems(items, featured);
  }, [items, entry, ctx.game, member.battleFormId]);

  const selected = member.itemId === null ? undefined : ctx.data.items.get(member.itemId);

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="section-label">
        Item
      </Label>
      <div className="flex items-center gap-2">
        <Picker
          id={id}
          groups={groups}
          selectedKey={member.itemId === null ? null : String(member.itemId)}
          onSelect={(item) => {
            onChange({ itemId: item.id });
          }}
          getKey={itemKey}
          getName={itemName}
          getKeywords={itemKeywords}
          aria-label={selected ? `Item: ${selected.name}` : 'Item: none'}
          aria-describedby={fieldIssues.length > 0 ? issuesId : undefined}
          invalid={fieldIssues.some((i) => i.severity === 'error')}
          searchLabel="Search items"
          listLabel="Items"
          searchPlaceholder="Search items or effects…"
          emptyMessage="No items match."
          contentClassName="sm:min-w-96"
          renderRow={(item) => (
            <span className="flex min-w-0 flex-1 items-center gap-2.5">
              <ItemSprite item={item} size={28} decorative />
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-fg">{item.name}</span>
                {item.shortEffect && (
                  <span className="truncate text-xs text-muted">{item.shortEffect}</span>
                )}
              </span>
            </span>
          )}
        >
          {selected ? (
            <>
              <ItemSprite item={selected} size={28} decorative />
              <span className="flex min-w-0 flex-col py-1">
                <span className="truncate font-medium">{selected.name}</span>
                {selected.shortEffect && (
                  <span className="truncate text-xs text-muted">{selected.shortEffect}</span>
                )}
              </span>
            </>
          ) : (
            <span className="text-faint">No item</span>
          )}
        </Picker>
        {selected && (
          <IconButton
            label="Remove item"
            icon={<XIcon />}
            variant="ghost"
            onClick={() => {
              onChange({ itemId: null });
            }}
          />
        )}
      </div>
      <FieldIssues id={issuesId} issues={fieldIssues} />
    </div>
  );
}

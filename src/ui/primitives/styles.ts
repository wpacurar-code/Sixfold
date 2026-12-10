/**
 * Class fragments shared by several primitives. Kept as plain strings so Tailwind's scanner sees
 * every utility literally.
 */

/** Enter/exit for Radix floating content (popover, menu, select, tooltip), offset by side. */
export const floatingMotion =
  'data-[state=open]:animate-fx-in data-[state=delayed-open]:animate-fx-in data-[state=instant-open]:animate-fx-in data-[state=closed]:animate-fx-out [--fx-scale:0.97] data-[side=top]:[--fx-y:4px] data-[side=bottom]:[--fx-y:-4px] data-[side=left]:[--fx-x:4px] data-[side=right]:[--fx-x:-4px]';

/** Surface treatment for floating panels. */
export const floatingSurface =
  'z-50 rounded-lg border border-subtle bg-overlay text-fg shadow-overlay outline-none';

/** Text-field look shared by Input, Textarea, Select and Combobox triggers. */
export const fieldBase =
  'w-full min-w-0 rounded-md border border-strong bg-surface text-base text-fg transition-[border-color,background-color] duration-120 ease-standard hover:border-faint disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-danger';

/** Row inside a menu, select or combobox list. */
export const listItem =
  'relative flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-base outline-none select-none [&_svg]:size-4 [&_svg]:shrink-0';

/** Highlight and disabled states as Radix exposes them (`data-highlighted`, `data-disabled=""`). */
export const radixListItemState =
  'data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[highlighted]:bg-surface-2';

/** The same states as cmdk exposes them (`data-selected="true"`, `data-disabled="true|false"`). */
export const cmdkListItemState =
  'data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50 data-[selected=true]:bg-surface-2';

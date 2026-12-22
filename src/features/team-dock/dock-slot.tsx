import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CircleAlertIcon,
  CopyIcon,
  GripVerticalIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
  TriangleAlertIcon,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useId } from 'react';

import type { TeamMember } from '@/domain';
import { ItemSprite } from '@/features/member-editor';
import { cn } from '@/lib/cn';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  duration,
  easing,
  IconButton,
  Sprite,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TypeBadge,
  typeLabel,
} from '@/ui';

import { slotName, type SlotInfo } from './dock-model';

export interface SlotMenuActions {
  readonly onEdit: () => void;
  readonly onDuplicate: (() => void) | null;
  readonly onMoveUp: (() => void) | null;
  readonly onMoveDown: (() => void) | null;
  readonly onRemove: () => void;
}

export interface DockSlotProps extends SlotMenuActions {
  readonly member: TeamMember;
  readonly info: SlotInfo;
  readonly index: number;
  /** Newly added: the artwork pops in with a glow in its type colour. */
  readonly fresh: boolean;
}

/** One filled, sortable slot: drag handle, the edit button and the actions menu. */
export function DockSlot({ member, info, index, fresh, ...menu }: DockSlotProps) {
  const descriptionId = useId();
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: member.uid });
  const name = slotName(info);
  const primary = info.types?.[0];

  return (
    <div
      ref={setNodeRef}
      // Pointer drags start anywhere on the slot; keyboard drags only from the handle
      // (dnd-kit ignores Space/Enter that does not come from the activator node).
      {...listeners}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      data-slot-index={index}
      data-type={primary}
      className={cn(
        'group/slot relative flex items-stretch rounded-lg border border-subtle bg-surface shadow-raised transition-[border-color,box-shadow] duration-120 ease-standard hover:border-strong',
        isDragging && 'z-10 border-strong shadow-overlay',
      )}
    >
      <button
        ref={setActivatorNodeRef}
        type="button"
        {...attributes}
        aria-label={`Reorder ${name}`}
        className="flex w-6 shrink-0 cursor-grab touch-none items-center justify-center rounded-l-lg text-faint transition-colors duration-120 hover:bg-surface-2 hover:text-muted focus-visible:outline-offset-[-2px] active:cursor-grabbing"
      >
        <GripVerticalIcon aria-hidden className="size-4" />
      </button>

      <button
        type="button"
        onClick={menu.onEdit}
        aria-label={`Edit ${name}`}
        aria-describedby={descriptionId}
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-2 pr-1 text-left focus-visible:outline-offset-[-2px]"
      >
        <SlotArtwork
          member={member}
          spriteId={info.spriteId}
          title={info.speciesName}
          fresh={fresh}
        />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-base font-semibold text-fg">{info.title}</span>
            <IssueIndicator info={info} />
          </span>
          {info.title !== info.speciesName && (
            <span className="-mt-1 truncate text-xs text-muted">{info.speciesName}</span>
          )}
          <span className="flex items-center gap-1.5">
            {info.types?.map((type) => (
              <TypeBadge key={type} type={type} size="sm" className="min-w-0 px-1.5" />
            ))}
          </span>
          <MoveDots types={info.moveTypes} />
        </span>
        <SlotDescription id={descriptionId} info={info} index={index} />
      </button>

      <div className="flex shrink-0 flex-col items-center justify-between py-1.5 pr-1.5">
        <SlotMenu name={name} {...menu} />
        {info.item && (
          <span title={info.item.name} className="grid size-7 place-items-center">
            <ItemSprite item={info.item} size={24} />
          </span>
        )}
      </div>
    </div>
  );
}

function SlotArtwork({
  member,
  spriteId,
  title,
  fresh,
}: {
  member: TeamMember;
  spriteId: number;
  title: string;
  fresh: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const pop = fresh && !reduceMotion;
  return (
    <span className="relative grid size-14 shrink-0 place-items-center rounded-md bg-type-soft">
      {pop && (
        <motion.span
          aria-hidden
          className="pointer-events-none absolute -inset-1 rounded-lg bg-type/40 blur-md"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 1, 0] }}
          transition={{ duration: 0.9, ease: easing, times: [0, 0.3, 1] }}
        />
      )}
      <motion.span
        className="relative"
        initial={pop ? { scale: 0.9, opacity: 0 } : false}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: duration.slow, ease: easing }}
      >
        <Sprite pokemonId={spriteId} shiny={member.shiny} alt={title} size={56} />
      </motion.span>
    </span>
  );
}

function MoveDots({ types }: { types: SlotInfo['moveTypes'] }) {
  return (
    <span aria-hidden className="flex items-center gap-1">
      {types.map((type, i) =>
        type === null ? (
          <span key={i} className="size-2 rounded-full border border-dashed border-strong" />
        ) : (
          <span
            key={i}
            data-type={type}
            title={typeLabel(type)}
            className="size-2 rounded-full bg-type"
          />
        ),
      )}
    </span>
  );
}

function IssueIndicator({ info }: { info: SlotInfo }) {
  const errors = info.errors.length;
  const list = errors > 0 ? info.errors : info.warnings;
  if (list.length === 0) return null;
  const Icon = errors > 0 ? CircleAlertIcon : TriangleAlertIcon;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          aria-hidden
          className={cn(
            'ml-auto inline-flex h-5 shrink-0 items-center gap-0.5 rounded-sm px-1 numeric text-xs font-semibold',
            errors > 0 ? 'bg-danger-soft text-danger' : 'bg-warning-soft text-warning',
          )}
        >
          <Icon className="size-3" />
          {list.length}
        </span>
      </TooltipTrigger>
      <TooltipContent side="left" className="flex-col items-start gap-1">
        {list.map((issue) => (
          <span key={`${issue.code}-${String(issue.index ?? '')}`}>{issue.message}</span>
        ))}
      </TooltipContent>
    </Tooltip>
  );
}

/** Screen-reader summary of what the slot shows visually. */
function SlotDescription({ id, info, index }: { id: string; info: SlotInfo; index: number }) {
  const parts = [
    `Slot ${index + 1}.`,
    info.types ? `${info.types.map(typeLabel).join(' and ')} type.` : '',
    info.item ? `Holding ${info.item.name}.` : 'No item.',
    info.moveNames.length > 0 ? `Moves: ${info.moveNames.join(', ')}.` : 'No moves.',
    info.errors.length > 0
      ? `${info.errors.length} ${info.errors.length === 1 ? 'problem' : 'problems'}: ${info.errors.map((i) => i.message).join(' ')}`
      : '',
    info.errors.length === 0 && info.warnings.length > 0
      ? `${info.warnings.length} ${info.warnings.length === 1 ? 'warning' : 'warnings'}: ${info.warnings.map((i) => i.message).join(' ')}`
      : '',
  ];
  return (
    <span id={id} className="sr-only">
      {parts.filter(Boolean).join(' ')}
    </span>
  );
}

function SlotMenu({
  name,
  onEdit,
  onDuplicate,
  onMoveUp,
  onMoveDown,
  onRemove,
}: SlotMenuActions & { name: string }) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <IconButton
          label={`Actions for ${name}`}
          icon={<MoreHorizontalIcon />}
          size="sm"
          className="size-7 opacity-70 group-hover/slot:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        <DropdownMenuItem onSelect={onEdit}>
          <PencilIcon aria-hidden />
          Edit
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!onDuplicate} onSelect={() => onDuplicate?.()}>
          <CopyIcon aria-hidden />
          Duplicate
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={!onMoveUp} onSelect={() => onMoveUp?.()}>
          <ArrowUpIcon aria-hidden />
          Move up
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!onMoveDown} onSelect={() => onMoveDown?.()}>
          <ArrowDownIcon aria-hidden />
          Move down
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="danger" onSelect={onRemove}>
          <Trash2Icon aria-hidden />
          Remove
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** A free slot: dashed, and a shortcut to the Pokédex search. */
export function EmptySlot({ index, onAdd }: { index: number; onAdd: () => void }) {
  return (
    <button
      type="button"
      onClick={onAdd}
      aria-label={`Slot ${index + 1} is empty. Add from the Pokédex`}
      className="flex w-full cursor-pointer items-center gap-3 rounded-lg border border-dashed border-strong/70 bg-transparent py-2 pr-3 pl-[calc(1.5rem+1px)] text-left transition-colors duration-120 ease-standard hover:border-faint hover:bg-surface-2/60"
    >
      <span className="grid size-14 shrink-0 place-items-center rounded-md border border-dashed border-strong text-faint">
        <PlusIcon aria-hidden className="size-5" />
      </span>
      <span className="flex flex-col">
        <span className="text-sm font-medium text-muted">Add from the Pokédex</span>
        <span className="numeric text-2xs text-faint">Slot {index + 1}</span>
      </span>
    </button>
  );
}

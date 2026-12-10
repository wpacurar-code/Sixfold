import { XIcon } from 'lucide-react';
import { useId, useMemo, useState, type ReactNode } from 'react';

import type { TeamMember } from '@/domain';
import { cn } from '@/lib/cn';
import { CategoryIcon, IconButton, SegmentedControl, TypeBadge, typeLabel } from '@/ui';

import { FieldIssues } from './field-issues';
import { MOVE_SORTS, moveOptions, sortMoves, type MoveOption, type MoveSort } from './moves';
import { Picker } from './picker';
import type { EditorFieldProps } from './types';

const SLOTS = [0, 1, 2, 3] as const;
type SlotIndex = (typeof SLOTS)[number];

const moveKey = (option: MoveOption) => String(option.id);
const moveName = (option: MoveOption) => option.name;
const moveKeywords = (option: MoveOption) => [
  typeLabel(option.resolved.type),
  option.resolved.category,
  option.learnLabel,
  option.resolved.move.shortEffect,
];

const stat = (value: number | null, suffix = ''): string =>
  value === null ? '—' : `${value}${suffix}`;

/** Four move slots, each a picker over the Pokémon's learnable moves in this game. */
export function MoveSlots({ member, ctx, onChange, issues }: EditorFieldProps) {
  const [sort, setSort] = useState<MoveSort>('name');
  const options = moveOptions(member.pokemonId, ctx);
  const sorted = useMemo(() => sortMoves(options, sort), [options, sort]);
  const groups = useMemo(() => [{ id: 'moves', items: sorted }], [sorted]);
  const byId = useMemo(() => new Map(options.map((o) => [o.id, o])), [options]);
  const moveIssues = issues.filter((i) => i.field === 'moves');

  const setMove = (slot: SlotIndex, moveId: number | null) => {
    const moves: TeamMember['moves'] = [...member.moves];
    moves[slot] = moveId;
    onChange({ moves });
  };

  const header = (
    <div className="flex flex-col gap-2 border-b border-subtle px-3 py-2">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-muted">
          {options.length} learnable {options.length === 1 ? 'move' : 'moves'}
        </span>
        <SegmentedControl
          aria-label="Sort moves by"
          size="sm"
          value={sort}
          onValueChange={setSort}
          options={MOVE_SORTS}
        />
      </div>
      <div
        aria-hidden
        className="grid grid-cols-[4.5rem_1rem_minmax(0,1fr)_2.25rem_2.25rem_1.75rem_4.5rem] gap-2 pr-5 text-2xs tracking-label text-faint uppercase"
      >
        <span>Type</span>
        <span />
        <span>Move</span>
        <span className="text-right">Pow</span>
        <span className="text-right">Acc</span>
        <span className="text-right">PP</span>
        <span className="text-right">Learnt</span>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {SLOTS.map((slot) => {
          const moveId = member.moves[slot];
          const takenElsewhere = new Map(
            member.moves.flatMap((id, i) => (id !== null && i !== slot ? [[id, i] as const] : [])),
          );
          return (
            <MoveSlot
              key={slot}
              slot={slot}
              moveId={moveId}
              selected={moveId === null ? undefined : byId.get(moveId)}
              fallbackName={moveId === null ? undefined : ctx.data.moves.get(moveId)?.name}
              groups={groups}
              header={header}
              takenElsewhere={takenElsewhere}
              issues={moveIssues.filter((i) => i.index === slot)}
              onSelect={(id) => {
                setMove(slot, id);
              }}
            />
          );
        })}
      </div>
      <FieldIssues issues={moveIssues.filter((i) => i.index === undefined)} />
    </div>
  );
}

interface MoveSlotProps {
  readonly slot: SlotIndex;
  readonly moveId: number | null;
  /** The chosen move when it is learnable (else see `fallbackName`). */
  readonly selected: MoveOption | undefined;
  readonly fallbackName: string | undefined;
  readonly groups: readonly { id: string; items: readonly MoveOption[] }[];
  readonly header: ReactNode;
  /** Move id → the other slot that already holds it. */
  readonly takenElsewhere: ReadonlyMap<number, number>;
  readonly issues: EditorFieldProps['issues'];
  readonly onSelect: (moveId: number | null) => void;
}

function MoveSlot({
  slot,
  moveId,
  selected,
  fallbackName,
  groups,
  header,
  takenElsewhere,
  issues,
  onSelect,
}: MoveSlotProps) {
  const issuesId = useId();
  const label = `Move ${slot + 1}`;
  const name = selected?.name ?? fallbackName;
  const hasError = issues.some((i) => i.severity === 'error');

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between">
        <span aria-hidden className="text-2xs font-medium tracking-label text-faint uppercase">
          {label}
        </span>
      </div>
      <div className="flex items-center gap-1.5" data-type={selected?.resolved.type}>
        <Picker
          groups={groups}
          selectedKey={moveId === null ? null : String(moveId)}
          onSelect={(option) => {
            onSelect(option.id);
          }}
          getKey={moveKey}
          getName={moveName}
          getKeywords={moveKeywords}
          isDisabled={(option) => takenElsewhere.has(option.id)}
          aria-label={name ? `${label}: ${name}` : `${label}: empty`}
          aria-describedby={issues.length > 0 ? issuesId : undefined}
          invalid={hasError}
          searchLabel={`Search moves for ${label.toLowerCase()}`}
          listLabel="Learnable moves"
          searchPlaceholder="Search moves, types or effects…"
          emptyMessage="No learnable moves match."
          header={header}
          contentClassName="w-[min(34rem,calc(100vw-2rem))]"
          className={cn(
            'min-h-12',
            selected && 'border-type/45 bg-type-soft hover:border-type',
            hasError && 'border-danger',
          )}
          renderRow={(option, state) => (
            <MoveRow
              option={option}
              takenSlot={state.disabled ? takenElsewhere.get(option.id) : undefined}
            />
          )}
        >
          {selected ? (
            <SelectedMove option={selected} />
          ) : name ? (
            <span className="truncate font-medium text-danger">{name}</span>
          ) : (
            <span className="text-faint">Choose a move</span>
          )}
        </Picker>
        {moveId !== null && (
          <IconButton
            label={`Clear ${label.toLowerCase()}`}
            icon={<XIcon />}
            size="sm"
            onClick={() => {
              onSelect(null);
            }}
          />
        )}
      </div>
      <FieldIssues id={issuesId} issues={issues} />
    </div>
  );
}

function SelectedMove({ option }: { option: MoveOption }) {
  const { resolved } = option;
  return (
    <span data-type={resolved.type} className="flex min-w-0 flex-1 items-center gap-2">
      <span aria-hidden className="h-7 w-1 shrink-0 rounded-full bg-type" />
      <span className="flex min-w-0 flex-col">
        <span className="truncate font-semibold text-type-ink">{option.name}</span>
        <span className="flex items-center gap-1.5 text-2xs text-type-ink/80">
          <span className="font-semibold tracking-label uppercase">{typeLabel(resolved.type)}</span>
          <CategoryIcon category={resolved.category} size={12} />
          <span className="numeric">
            {resolved.category === 'status' ? '' : `${stat(resolved.power)} · `}
            {stat(resolved.accuracy, '%')} · {stat(resolved.pp)} PP
          </span>
        </span>
      </span>
    </span>
  );
}

function MoveRow({ option, takenSlot }: { option: MoveOption; takenSlot: number | undefined }) {
  const { resolved } = option;
  return (
    <span className="grid w-full grid-cols-[4.5rem_1rem_minmax(0,1fr)_2.25rem_2.25rem_1.75rem_4.5rem] items-center gap-2">
      <TypeBadge type={resolved.type} size="sm" className="min-w-0" />
      <CategoryIcon category={resolved.category} size={15} />
      <span className="truncate text-fg">
        {option.name}
        {takenSlot !== undefined && (
          <span className="ml-1.5 text-xs text-muted">· in move {takenSlot + 1}</span>
        )}
      </span>
      <span className="text-right numeric text-sm text-fg">
        <span className="sr-only">Power </span>
        {stat(resolved.power)}
      </span>
      <span className="text-right numeric text-sm text-muted">
        <span className="sr-only">Accuracy </span>
        {stat(resolved.accuracy)}
      </span>
      <span className="text-right numeric text-sm text-muted">
        <span className="sr-only">PP </span>
        {stat(resolved.pp)}
      </span>
      <span className="truncate text-right text-xs text-muted" title={option.learnDetail}>
        <span className="sr-only">Learnt by </span>
        {option.learnLabel}
      </span>
    </span>
  );
}

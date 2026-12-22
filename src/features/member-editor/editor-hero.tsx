import { SparklesIcon } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useId, useState } from 'react';

import type { PokemonEntry, StatTuple, Types } from '@/data/schema';
import { baseStatTotal, MAX_LEVEL, type StatSystem } from '@/domain';
import { cn } from '@/lib/cn';
import {
  DexNumber,
  duration,
  easing,
  IconButton,
  Input,
  Label,
  SegmentedControl,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sprite,
  StatHex,
  TypeBadge,
  type SegmentedOption,
} from '@/ui';

import { BattleFormPicker } from './battle-form-picker';
import {
  baseHexScale,
  genderOptions,
  hexScale,
  toStatRecord,
  type NatureMarks,
} from './editor-model';
import { FieldIssues } from './field-issues';
import { NumberField } from './number-field';
import type { EditorFieldProps } from './types';

export interface EditorHeroProps extends EditorFieldProps {
  /** The member's own (team-eligible) entry. */
  readonly entry: PokemonEntry;
  /** The entry that battles: the battle form when one is set and legal. */
  readonly battling: PokemonEntry;
  readonly types: Types;
  readonly finalStats: StatTuple;
  /** Untrained stats at the same level, drawn as the ghost polygon. */
  readonly baselineStats: StatTuple;
  readonly baseStats: StatTuple;
  readonly natureMarks: NatureMarks;
  readonly system: StatSystem;
}

const GENDER_LABEL = { M: 'Male', F: 'Female' } as const;
const UNSET = 'unset';

export function EditorHero(props: EditorHeroProps) {
  const { member, ctx, onChange, issues, entry, battling, types } = props;
  const nicknameId = useId();
  const levelId = useId();
  const genderId = useId();
  const levelIssuesId = useId();
  const genders = genderOptions(entry.genderRate);
  const levelIssues = issues.filter((i) => i.field === 'level');

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Artwork
          battling={battling}
          types={types}
          shiny={member.shiny}
          onShinyChange={(shiny) => {
            onChange({ shiny });
          }}
        />
        <StatPanel {...props} />
      </div>

      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_6.5rem_9.5rem]">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={nicknameId}>Nickname</Label>
          <Input
            id={nicknameId}
            maxLength={24}
            autoComplete="off"
            spellCheck={false}
            placeholder={entry.name}
            value={member.nickname ?? ''}
            onChange={(event) => {
              const text = event.target.value.slice(0, 24);
              onChange({ nickname: text === '' ? null : text });
            }}
            onBlur={(event) => {
              const clean = event.target.value.replace(/\s+/g, ' ').trim();
              const next = clean === '' ? null : clean;
              if (next !== member.nickname) onChange({ nickname: next });
            }}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={levelId}>Level</Label>
          <NumberField
            id={levelId}
            value={member.level}
            min={1}
            max={MAX_LEVEL}
            className="h-9 text-base"
            aria-invalid={levelIssues.length > 0 || undefined}
            aria-describedby={levelIssues.length > 0 ? levelIssuesId : undefined}
            onCommit={(value) => {
              const level = Math.min(MAX_LEVEL, Math.max(1, Math.trunc(value)));
              if (level !== member.level) onChange({ level });
              return level;
            }}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={genderId}>Gender</Label>
          {genders.length === 0 ? (
            <p
              id={genderId}
              className="flex h-9 items-center rounded-md border border-dashed border-subtle px-3 text-sm text-muted"
            >
              Genderless
            </p>
          ) : (
            <Select
              value={member.gender ?? UNSET}
              onValueChange={(value) => {
                onChange({ gender: value === 'M' || value === 'F' ? value : null });
              }}
            >
              <SelectTrigger id={genderId}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={UNSET}>Unspecified</SelectItem>
                {genders.map((g) => (
                  <SelectItem key={g} value={g}>
                    {GENDER_LABEL[g]} {g === 'M' ? '♂' : '♀'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>
      <FieldIssues id={levelIssuesId} issues={levelIssues} />

      <BattleFormPicker
        member={member}
        ctx={ctx}
        onChange={onChange}
        issues={issues}
        entry={entry}
      />
      <FieldIssues
        issues={issues.filter((i) => i.field === 'battleForm' || i.field === 'pokemon')}
      />
    </div>
  );
}

function Artwork({
  battling,
  types,
  shiny,
  onShinyChange,
}: {
  battling: PokemonEntry;
  types: Types;
  shiny: boolean;
  onShinyChange: (shiny: boolean) => void;
}) {
  const [primary, secondary = primary] = types;
  return (
    <div
      data-type={primary}
      className="relative isolate flex min-h-60 flex-col overflow-hidden rounded-xl border border-subtle bg-surface-2"
    >
      <span
        aria-hidden
        className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_35%_35%,var(--type-soft),transparent_65%)]"
      />
      <span
        aria-hidden
        data-type={secondary}
        className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_80%_90%,var(--type-soft),transparent_55%)]"
      />
      <span
        aria-hidden
        className="absolute -right-10 -bottom-10 -z-10 size-48 rounded-full border-[18px] border-type/10"
      />
      <div className="flex items-start justify-between p-3">
        <DexNumber value={battling.nationalDex} className="text-sm text-muted" />
        <IconButton
          label={shiny ? 'Shiny: on' : 'Shiny: off'}
          aria-pressed={shiny}
          size="sm"
          variant="ghost"
          tooltipSide="left"
          className={cn('bg-surface/70 backdrop-blur', shiny && 'text-accent-text')}
          icon={<SparklesIcon className={cn(shiny && 'fill-current')} />}
          onClick={() => {
            onShinyChange(!shiny);
          }}
        />
      </div>
      <div className="grid flex-1 place-items-center px-4">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={`${battling.id}-${String(shiny)}`}
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: duration.slow, ease: easing }}
          >
            <Sprite
              pokemonId={battling.id}
              shiny={shiny}
              size={168}
              alt={`${shiny ? 'Shiny ' : ''}${battling.displayName}`}
              className="drop-shadow-[0_10px_18px_color-mix(in_oklab,var(--type)_35%,transparent)]"
            />
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="flex flex-wrap gap-1.5 p-3 pt-0">
        {types.map((type) => (
          <TypeBadge key={type} type={type} variant="solid" size="sm" />
        ))}
      </div>
    </div>
  );
}

/** What the hero hexagon draws: the species' base stats, or the member's stats at its level. */
type StatView = 'base' | 'level';

function StatPanel({
  member,
  battling,
  entry,
  finalStats,
  baselineStats,
  baseStats,
  natureMarks,
  system,
}: EditorHeroProps) {
  const [view, setView] = useState<StatView>('base');
  const { level } = member;
  const bst = baseStatTotal(baseStats);
  const total = view === 'base' ? bst : finalStats.reduce((sum, v) => sum + v, 0);
  // Spelled out, not "Lv.": a radio's visible text must be its accessible name (WCAG 2.5.3).
  const viewOptions: readonly SegmentedOption<StatView>[] = [
    { value: 'base', label: 'Base' },
    { value: 'level', label: `Level ${level}` },
  ];

  return (
    <div className="flex flex-col rounded-xl border border-subtle bg-surface p-3">
      <div className="flex items-baseline justify-between gap-2">
        <span className="section-label">
          {battling.id === entry.id ? 'Stats' : `${battling.displayName} stats`}
        </span>
        <span className="text-xs text-muted">
          Lv. <span className="numeric text-fg">{level}</span>
          <span aria-hidden> · </span>
          <span className="sr-only">, </span>
          BST <span className="numeric text-fg">{bst}</span>
        </span>
      </div>
      <SegmentedControl
        aria-label="Show stats"
        size="sm"
        value={view}
        onValueChange={setView}
        options={viewOptions}
        className="mt-2 self-start"
      />
      <div className="grid flex-1 place-items-center py-2">
        {view === 'base' ? (
          <StatHex
            values={toStatRecord(baseStats)}
            max={baseHexScale(baseStats)}
            size={248}
            label="Base stats"
          />
        ) : (
          <StatHex
            values={toStatRecord(finalStats)}
            compare={toStatRecord(baselineStats)}
            max={hexScale(level, system)}
            nature={natureMarks}
            size={248}
            label={`Final stats at level ${level}`}
            compareLabel="untrained"
          />
        )}
      </div>
      <div className="flex items-center justify-between gap-3 text-2xs text-muted">
        {view === 'level' && (
          <span className="flex items-center gap-3">
            <span className="flex items-center gap-1.5">
              <span aria-hidden className="h-0.5 w-3.5 rounded-full bg-accent" />
              Final
            </span>
            <span className="flex items-center gap-1.5">
              <span aria-hidden className="w-3.5 border-t border-dashed border-muted" />
              Untrained
            </span>
          </span>
        )}
        <span className="ml-auto">
          Total <span className="numeric text-fg">{total}</span>
        </span>
      </div>
    </div>
  );
}

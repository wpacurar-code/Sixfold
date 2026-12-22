import { InfoIcon } from 'lucide-react';
import { useEffect, useId, useState } from 'react';

import { STAT_KEYS, type StatKey, type StatTuple } from '@/data/schema';
import { cn } from '@/lib/cn';
import {
  Button,
  Meter,
  NumberTicker,
  Slider,
  STAT_BG_CLASS,
  STAT_LABELS,
  STAT_SHORT_LABELS,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/ui';

import { statSystemNote, type NatureMarks } from './editor-model';
import { FieldIssues } from './field-issues';
import { NumberField } from './number-field';
import {
  applyPreset,
  effectiveIvs,
  EV_STEP,
  GEN12_PRESETS,
  isPresetActive,
  MODERN_PRESETS,
  setEv,
  setIv,
  spreadLimits,
  sumStats,
} from './spread';
import type { EditorFieldProps } from './types';

export interface StatEditorProps extends EditorFieldProps {
  readonly baseStats: StatTuple;
  /** Final stats at the member's level, including any preview (hovered nature, dragged slider). */
  readonly finalStats: StatTuple;
  readonly natureMarks: NatureMarks;
  /** EVs being dragged but not committed yet; `undefined` when idle. */
  readonly previewEvs: StatTuple | undefined;
  readonly onPreviewEvs: (evs: StatTuple | undefined) => void;
}

/** How long the "capped at the budget" warning stays up after a clamped edit. */
const CAP_NOTICE_MS = 2600;

const GRID =
  'grid grid-cols-[4.75rem_2.25rem_3.75rem_4.25rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 sm:grid-cols-[4.75rem_2.25rem_3.75rem_minmax(0,1fr)_4.25rem_3.5rem]';

/**
 * Base / IV / EV / stats-at-level table. Modern games get EV sliders with a 510 budget meter and
 * presets; Gen 1/2 gets DVs (HP derived) and uncapped stat experience; simplified games only show
 * stats.
 */
export function StatEditor(props: StatEditorProps) {
  const { ctx } = props;
  const system = ctx.game.features.statSystem;
  const note = statSystemNote(ctx.game);

  return (
    <div className="flex flex-col gap-4">
      {note && (
        <p className="flex items-start gap-2 text-sm text-muted">
          <InfoIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-faint" />
          {note}
        </p>
      )}
      {system === 'simplified' ? <ReadOnlyStats {...props} /> : <TrainableStats {...props} />}
    </div>
  );
}

function NatureMark({ effect }: { effect: 'up' | 'down' | undefined }) {
  if (!effect) return null;
  return (
    <span
      className={cn(
        'text-xs font-semibold',
        effect === 'up' ? 'text-accent-text' : 'text-eff-quarter dark:text-eff-0',
      )}
    >
      <span aria-hidden>{effect === 'up' ? '▲' : '▼'}</span>
      <span className="sr-only">
        {effect === 'up' ? ', raised by nature' : ', lowered by nature'}
      </span>
    </span>
  );
}

function StatName({ stat, marks }: { stat: StatKey; marks: NatureMarks }) {
  return (
    <span className="flex items-center gap-1.5 text-sm font-medium text-fg">
      <span aria-hidden className={cn('size-2 shrink-0 rounded-full', STAT_BG_CLASS[stat])} />
      <span title={STAT_LABELS[stat]}>{STAT_SHORT_LABELS[stat]}</span>
      <NatureMark effect={marks[stat]} />
    </span>
  );
}

const READ_ONLY_GRID = 'grid grid-cols-[4.75rem_2.25rem_minmax(0,1fr)_3.5rem] items-center gap-x-3';

function ReadOnlyStats({ member, baseStats, finalStats, natureMarks }: StatEditorProps) {
  return (
    <div className="flex flex-col gap-2">
      {/* Visual column headings; each value carries its own screen-reader prefix. */}
      <div aria-hidden className={cn(READ_ONLY_GRID, 'border-b border-subtle pb-1.5')}>
        <span className="section-label">Stat</span>
        <span className="text-right section-label">Base</span>
        <span />
        <span className="text-right section-label">Lv. {member.level}</span>
      </div>
      <dl className={cn(READ_ONLY_GRID, 'gap-y-2')}>
        {STAT_KEYS.map((stat, i) => (
          <div key={stat} className="col-span-4 grid grid-cols-subgrid items-center">
            <dt>
              <StatName stat={stat} marks={natureMarks} />
            </dt>
            <dd className="text-right numeric text-sm text-muted">
              <span className="sr-only">Base </span>
              {baseStats[i]}
            </dd>
            <dd aria-hidden className="h-1.5 overflow-hidden rounded-full bg-surface-3">
              <span
                className={cn('block h-full origin-left rounded-full', STAT_BG_CLASS[stat])}
                style={{ transform: `scaleX(${Math.min(1, (baseStats[i] ?? 0) / 255)})` }}
              />
            </dd>
            <dd className="text-right numeric text-base font-semibold text-fg">
              <span className="sr-only">Level {member.level} </span>
              {finalStats[i]}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function TrainableStats({
  member,
  ctx,
  onChange,
  issues,
  baseStats,
  finalStats,
  natureMarks,
  previewEvs,
  onPreviewEvs,
}: StatEditorProps) {
  const system = ctx.game.features.statSystem;
  const gen12 = system === 'gen12';
  const limits = spreadLimits(system);
  const evs = previewEvs ?? member.evs;
  const shownIvs = effectiveIvs(member.ivs, system);
  const [capNotice, setCapNotice] = useState(0);
  const capId = useId();
  const evIssues = issues.filter((i) => i.field === 'evs');
  const ivIssues = issues.filter((i) => i.field === 'ivs');

  useEffect(() => {
    if (capNotice === 0) return;
    const timer = window.setTimeout(() => {
      setCapNotice(0);
    }, CAP_NOTICE_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [capNotice]);

  const commitEv = (index: number, requested: number): number => {
    const change = setEv(member.evs, index, requested, system);
    if (change.cappedByBudget) setCapNotice((n) => n + 1);
    if (change.value !== member.evs[index]) onChange({ evs: change.evs });
    return change.value;
  };

  const commitIv = (index: number, requested: number): number => {
    const ivs = setIv(member.ivs, index, requested, system);
    if (ivs !== member.ivs && ivs.some((v, i) => v !== member.ivs[i])) onChange({ ivs });
    return ivs[index] ?? 0;
  };

  const presets = gen12 ? GEN12_PRESETS : MODERN_PRESETS;
  const total = sumStats(evs);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
        {limits.evTotal === null ? (
          <p className="text-sm text-muted">
            Stat experience <span className="numeric text-fg">{total}</span>
          </p>
        ) : (
          <div
            data-capped={capNotice > 0 || undefined}
            className="flex-1 rounded-md p-2 ring-1 ring-transparent transition-[box-shadow,background-color] duration-200 ease-standard data-capped:bg-danger-soft data-capped:ring-danger sm:max-w-80"
          >
            <Meter
              label="EVs"
              value={total}
              max={limits.evTotal}
              aria-describedby={capNotice > 0 ? capId : undefined}
            />
          </div>
        )}
        <div role="group" aria-label="Spread presets" className="flex flex-wrap gap-1.5">
          {presets.map((preset) => {
            const active = isPresetActive(preset.id, member, system);
            return (
              <Tooltip key={preset.id}>
                <TooltipTrigger asChild>
                  <Button
                    size="sm"
                    variant="outline"
                    aria-pressed={active}
                    className="h-7 px-2.5 text-xs aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-accent-text"
                    onClick={() => {
                      onChange(applyPreset(preset.id, member, system));
                    }}
                  >
                    {preset.label}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{preset.description}</TooltipContent>
              </Tooltip>
            );
          })}
        </div>
      </div>
      <p id={capId} role="status" className="-mt-2 min-h-4 text-xs font-medium text-danger">
        {capNotice > 0 && limits.evTotal !== null
          ? `Capped: EVs can't exceed ${limits.evTotal} in total.`
          : ''}
      </p>

      <div role="table" aria-label="Stats" className="flex flex-col gap-2">
        <div role="row" className={cn(GRID, 'border-b border-subtle pb-1.5')}>
          <span role="columnheader" className="section-label">
            Stat
          </span>
          <span role="columnheader" className="text-right section-label">
            Base
          </span>
          <span role="columnheader" className="text-right section-label">
            {gen12 ? 'DV' : 'IV'}
          </span>
          <span role="columnheader" className="hidden section-label sm:block">
            {gen12 ? 'Stat exp.' : 'EVs'}
          </span>
          <span role="columnheader" className="text-right section-label">
            <span className="sm:sr-only">{gen12 ? 'Stat exp.' : 'EVs'}</span>
          </span>
          <span role="columnheader" className="text-right section-label">
            <span aria-hidden>Lv. {member.level}</span>
            <span className="sr-only">Level {member.level}</span>
          </span>
        </div>
        {STAT_KEYS.map((stat, i) => {
          const name = STAT_LABELS[stat];
          const derivedHp = gen12 && i === 0;
          const sharedSpecial = gen12 && i === 4;
          return (
            <div role="row" key={stat} className={GRID}>
              <span role="rowheader">
                <StatName stat={stat} marks={natureMarks} />
              </span>
              <span role="cell" className="text-right numeric text-sm text-muted">
                {baseStats[i]}
              </span>
              <span role="cell">
                {derivedHp || sharedSpecial ? (
                  <DerivedDv
                    value={shownIvs[i]}
                    label={`${name} DV`}
                    reason={
                      derivedHp
                        ? 'The HP DV is derived from the Attack, Defense, Speed and Special DVs (one bit each).'
                        : 'Sp. Atk and Sp. Def share one Special DV; edit it on the SpA row.'
                    }
                  />
                ) : (
                  <NumberField
                    aria-label={gen12 && i === 3 ? 'Special DV' : `${name} ${gen12 ? 'DV' : 'IV'}`}
                    value={member.ivs[i] ?? 0}
                    min={0}
                    max={limits.ivMax}
                    aria-invalid={ivIssues.some((x) => x.index === i) || undefined}
                    onCommit={(value) => commitIv(i, value)}
                  />
                )}
              </span>
              <span role="cell" className="order-last col-span-full sm:order-none sm:col-span-1">
                <Slider
                  label={`${name} ${gen12 ? 'stat experience' : 'EVs'}`}
                  value={[evs[i] ?? 0]}
                  min={0}
                  max={limits.evMax}
                  step={EV_STEP}
                  rangeClassName={STAT_BG_CLASS[stat]}
                  onValueChange={([value = 0]) => {
                    onPreviewEvs(setEv(member.evs, i, value, system).evs);
                  }}
                  onValueCommit={([value = 0]) => {
                    onPreviewEvs(undefined);
                    commitEv(i, value);
                  }}
                />
              </span>
              <span role="cell">
                <NumberField
                  aria-label={`${name} ${gen12 ? 'stat experience' : 'EVs'}`}
                  value={evs[i] ?? 0}
                  min={0}
                  max={limits.evMax}
                  step={EV_STEP}
                  aria-invalid={evIssues.some((x) => x.index === i) || undefined}
                  onCommit={(value) => commitEv(i, value)}
                />
              </span>
              <span
                role="cell"
                className="flex items-center justify-end gap-1 text-base font-semibold text-fg"
              >
                <NatureMark effect={natureMarks[stat]} />
                <span className="sr-only">
                  Level {member.level} {name} {finalStats[i]}
                </span>
                <NumberTicker aria-hidden value={finalStats[i] ?? 0} />
              </span>
            </div>
          );
        })}
      </div>
      <FieldIssues issues={[...evIssues, ...ivIssues]} />
    </div>
  );
}

function DerivedDv({ value, label, reason }: { value: number; label: string; reason: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          role="img"
          aria-label={`${label}: ${value}. ${reason}`}
          className="flex h-8 cursor-help items-center justify-end gap-1 rounded-md border border-dashed border-subtle px-2 numeric text-sm text-muted"
        >
          <InfoIcon aria-hidden className="size-3 text-faint" />
          {value}
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-56">{reason}</TooltipContent>
    </Tooltip>
  );
}

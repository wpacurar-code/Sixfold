/** The sections of the Pokémon detail sheet. Presentational: everything arrives resolved. */
import { ChevronRightIcon } from 'lucide-react';
import { Fragment, useId, type ReactNode } from 'react';

import { STAT_KEYS, type PokemonEntry, type StatTuple } from '@/data/schema';
import { baseStatTotal } from '@/domain';
import { cn } from '@/lib/cn';
import { Badge, SectionLabel, Sprite, StatBar, StatHex, TypeBadge } from '@/ui';

import {
  formatMultiplier,
  statRecord,
  type AbilityInfo,
  type DefenseGroup,
  type EvolutionMember,
} from './pokemon-info';

export function DetailSection({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <SectionLabel asChild>
        <h3 id={id}>{title}</h3>
      </SectionLabel>
      {children}
    </section>
  );
}

export function BaseStats({ stats, name }: { stats: StatTuple; name: string }) {
  const values = statRecord(stats);
  return (
    <div className="grid items-center gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
      <div className="flex flex-col gap-1.5">
        {STAT_KEYS.map((stat) => (
          <StatBar key={stat} stat={stat} value={values[stat]} />
        ))}
        <div className="mt-1 grid grid-cols-[3.25rem_2.5rem_1fr] items-center gap-2 border-t border-subtle pt-2">
          <span className="text-sm font-medium text-fg">Total</span>
          <span className="text-right numeric text-sm font-semibold text-fg">
            {baseStatTotal(stats)}
          </span>
        </div>
      </div>
      <StatHex
        values={values}
        label={`${name} base stats`}
        size={208}
        max={200}
        className="mx-auto"
      />
    </div>
  );
}

export function AbilityList({ abilities }: { abilities: readonly AbilityInfo[] }) {
  return (
    <ul className="flex flex-col gap-2">
      {abilities.map((ability) => (
        <li key={ability.id} className="rounded-md border border-subtle bg-surface-2/60 px-3 py-2">
          <p className="flex items-center gap-2 text-base font-medium text-fg">
            {ability.name}
            {ability.hidden && <Badge variant="outline">Hidden</Badge>}
          </p>
          {ability.effect !== '' && <p className="mt-0.5 text-sm text-muted">{ability.effect}</p>}
        </li>
      ))}
    </ul>
  );
}

export function EvolutionLine({
  stages,
  currentId,
  onSelect,
}: {
  stages: readonly (readonly EvolutionMember[])[];
  currentId: number;
  onSelect: (entry: PokemonEntry) => void;
}) {
  if (stages.length <= 1 && (stages[0]?.length ?? 0) <= 1) {
    return <p className="text-sm text-muted">Does not evolve.</p>;
  }
  return (
    <ol className="flex flex-wrap items-center gap-1.5">
      {stages.map((stage, depth) => (
        <Fragment key={depth}>
          {depth > 0 && (
            <li aria-hidden className="text-faint">
              <ChevronRightIcon className="size-4" />
            </li>
          )}
          <li>
            <ul className="flex flex-col gap-1.5">
              {stage.map((member) => (
                <li key={member.entry.id}>
                  <EvolutionChip
                    member={member}
                    current={member.entry.id === currentId}
                    onSelect={onSelect}
                  />
                </li>
              ))}
            </ul>
          </li>
        </Fragment>
      ))}
    </ol>
  );
}

function EvolutionChip({
  member,
  current,
  onSelect,
}: {
  member: EvolutionMember;
  current: boolean;
  onSelect: (entry: PokemonEntry) => void;
}) {
  const { entry, inPool } = member;
  const content = (
    <>
      <Sprite pokemonId={entry.id} alt="" size={32} />
      <span className="truncate">{entry.displayName}</span>
    </>
  );
  const base =
    'inline-flex h-10 max-w-44 items-center gap-1.5 rounded-md border pr-2.5 pl-1 text-sm font-medium';
  if (current) {
    return (
      <span
        aria-current="true"
        className={cn(base, 'border-strong bg-surface text-fg shadow-raised')}
      >
        {content}
      </span>
    );
  }
  if (!inPool) {
    return (
      <span
        title="Not available in this game"
        className={cn(base, 'border-dashed border-subtle text-faint [&_img]:opacity-50')}
      >
        {content}
        <span className="sr-only">(not available in this game)</span>
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={() => {
        onSelect(entry);
      }}
      className={cn(
        base,
        'cursor-pointer border-subtle bg-surface-2 text-muted transition-colors duration-120 ease-standard hover:border-strong hover:text-fg',
      )}
    >
      {content}
    </button>
  );
}

const MULTIPLIER_LABELS: Readonly<Record<number, string>> = {
  4: 'Takes 4× damage from',
  2: 'Takes 2× damage from',
  0.5: 'Takes ½ damage from',
  0.25: 'Takes ¼ damage from',
  0: 'Immune to',
};

const MULTIPLIER_CLASS: Readonly<Record<number, string>> = {
  4: 'bg-eff-4 text-eff-4-fg',
  2: 'bg-eff-2 text-eff-2-fg',
  0.5: 'bg-eff-half text-eff-half-fg',
  0.25: 'bg-eff-quarter text-eff-quarter-fg',
  0: 'bg-eff-0 text-eff-0-fg',
};

export function TypeDefenses({ groups }: { groups: readonly DefenseGroup[] }) {
  if (groups.length === 0)
    return <p className="text-sm text-muted">Takes neutral damage from every type.</p>;
  return (
    <dl className="flex flex-col gap-2">
      {groups.map(({ multiplier, types }) => (
        <div key={multiplier} className="grid grid-cols-[2.75rem_1fr] items-start gap-2">
          <dt>
            <span
              className={cn(
                'grid h-5 place-items-center rounded-sm numeric text-xs font-semibold',
                MULTIPLIER_CLASS[multiplier],
              )}
            >
              <span aria-hidden>{formatMultiplier(multiplier)}</span>
              <span className="sr-only">{MULTIPLIER_LABELS[multiplier]}</span>
            </span>
          </dt>
          <dd className="flex flex-wrap gap-1">
            {types.map((type) => (
              <TypeBadge key={type} type={type} size="sm" />
            ))}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function Measurements({ items }: { items: readonly (readonly [string, string])[] }) {
  return (
    <dl className="grid grid-cols-2 gap-2">
      {items.map(([label, value]) => (
        <div key={label} className="rounded-md border border-subtle px-3 py-2">
          <dt className="text-xs text-muted">{label}</dt>
          <dd className="numeric text-base text-fg">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

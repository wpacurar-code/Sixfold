import './team-card.css';

import { useReducedMotion } from 'motion/react';
import { useCallback, useMemo, useRef, type PointerEvent, type Ref } from 'react';

import { STAT_KEYS, type TeraType } from '@/data/schema';
import { MAX_TEAM_SIZE, type GameContext, type SharedTeam } from '@/domain';
import { romanGeneration } from '@/features/analysis/format';
import { cn } from '@/lib/cn';
import {
  CategoryIcon,
  formatDexNumber,
  GameBadge,
  itemSpriteUrl,
  Sprite,
  STAT_BG_CLASS,
  STAT_SHORT_LABELS,
  TypeBadge,
  typeLabel,
} from '@/ui';

import { CardMark } from './card-mark';
import { CARD_HEIGHT, CARD_WIDTH, EXPORT_EXCLUDE_ATTR } from './export';
import { cardMember, cardSummary, type CardMember, type CardSummary } from './model';

export interface TeamCardProps {
  team: SharedTeam;
  ctx: GameContext;
  /** Short link hint printed in the footer, e.g. `sixfold.app/share`. */
  shareHint?: string;
  /** Pointer-reactive holographic sheen (ignored with reduced motion). Default true. */
  interactive?: boolean;
  /** The card's root element (1200×630), e.g. for PNG export. */
  ref?: Ref<HTMLElement>;
  className?: string;
}

const STAT_SCALE_FLOOR = 1;

/**
 * The team card: a fixed 1200×630 artefact (the Open Graph size), always dark, rendered at
 * native size. Scale it with `<ScaledCard>`; export it with `renderCardPng`.
 */
export function TeamCard({
  team,
  ctx,
  shareHint,
  interactive = true,
  ref,
  className,
}: TeamCardProps) {
  const members = useMemo(
    () => team.members.flatMap((m) => cardMember(m, ctx) ?? []),
    [team.members, ctx],
  );
  const summary = useMemo(() => cardSummary(team.members, ctx), [team.members, ctx]);
  const reduceMotion = useReducedMotion();
  const localRef = useRef<HTMLElement | null>(null);
  const setRefs = useCallback(
    (node: HTMLElement | null) => {
      localRef.current = node;
      if (typeof ref === 'function') return ref(node);
      if (ref) ref.current = node;
      return undefined;
    },
    [ref],
  );

  const trackSheen = (event: PointerEvent<HTMLElement>) => {
    const node = localRef.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;
    node.style.setProperty('--sheen-x', `${x.toFixed(1)}%`);
    node.style.setProperty('--sheen-y', `${y.toFixed(1)}%`);
    node.style.setProperty('--sheen-angle', `${(180 + x * 0.9).toFixed(0)}deg`);
  };

  const slots = Array.from({ length: MAX_TEAM_SIZE }, (_, i) => members[i] ?? null);
  const { game } = ctx;

  return (
    <article
      ref={setRefs}
      data-theme="dark"
      aria-label={`${team.name}: team card`}
      onPointerMove={interactive && !reduceMotion ? trackSheen : undefined}
      style={{ width: CARD_WIDTH, height: CARD_HEIGHT, ['--card-accent' as string]: game.accent }}
      className={cn(
        'team-card bg-noise relative flex shrink-0 flex-col overflow-hidden rounded-[28px] px-8 pt-7 pb-6 font-sans text-fg',
        className,
      )}
    >
      <div aria-hidden className="team-card__grid pointer-events-none absolute inset-0 -z-10" />

      <header className="flex items-end justify-between gap-8">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 text-[12px] font-medium tracking-[0.14em] text-muted uppercase">
            <GameBadge
              name={game.name}
              shortName={game.shortName}
              accent={game.accent}
              className="h-6 border-strong bg-surface-2 text-[12px] tracking-normal normal-case"
            />
            <span>{game.kind === 'national' ? 'National Dex' : game.name}</span>
            <span aria-hidden className="text-faint">
              /
            </span>
            <span>Generation {romanGeneration(game.generation)}</span>
          </div>
          <h2 className="mt-2 truncate pb-1 text-[44px] leading-[1] font-semibold tracking-[-0.04em] text-fg">
            {team.name}
          </h2>
        </div>
        <div className="flex shrink-0 items-center gap-2 pb-2">
          <CardMark className="size-7" />
          <span className="text-[20px] font-semibold tracking-[-0.03em]">Sixfold</span>
        </div>
      </header>

      <ol className="mt-4 grid min-h-0 flex-1 grid-cols-3 grid-rows-2 gap-3" aria-label="Members">
        {slots.map((member, index) =>
          member ? (
            <MemberPanel key={member.uid} member={member} />
          ) : (
            // Empty slots have no identity beyond their position.
            <EmptySlot key={`empty-${index}`} index={index} />
          ),
        )}
      </ol>

      <CardFooter summary={summary} shareHint={shareHint} />

      <div
        aria-hidden
        {...{ [EXPORT_EXCLUDE_ATTR]: '' }}
        className="team-card__sheen pointer-events-none absolute inset-0 rounded-[inherit]"
      />
    </article>
  );
}

function slotLabel(index: number) {
  return String(index + 1).padStart(2, '0');
}

function MemberPanel({ member }: { member: CardMember }) {
  const [primary, secondary] = member.types;
  const maxStat = Math.max(STAT_SCALE_FLOOR, ...member.stats);
  return (
    <li className="team-card__panel relative flex min-w-0 flex-col overflow-hidden rounded-[18px] border border-subtle p-3">
      <div className="flex min-h-0 flex-1 gap-3">
        <div className="relative grid size-[116px] shrink-0 place-items-center">
          <div
            aria-hidden
            data-type={primary}
            className="team-card__glow absolute -inset-4 rounded-full"
          />
          {secondary && (
            <div
              aria-hidden
              data-type={secondary}
              className="team-card__glow absolute top-6 -right-6 size-24 rounded-full opacity-80"
            />
          )}
          <Sprite
            pokemonId={member.artworkId}
            shiny={member.shiny}
            alt={member.name}
            size={112}
            loading="eager"
            className="team-card__artwork relative"
          />
          {member.formLabel && (
            <span className="absolute top-0 left-0 rounded-full border border-strong bg-bg/80 px-1.5 text-[9.5px] leading-4 font-semibold tracking-[0.1em] text-fg uppercase">
              {member.formLabel}
            </span>
          )}
          {member.teraType && <TeraChip type={member.teraType} />}
        </div>

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-baseline gap-1.5">
            <h3 className="truncate text-[17px] leading-[22px] font-semibold tracking-[-0.02em]">
              {member.name}
            </h3>
            <span className="ml-auto shrink-0 numeric text-[11px] text-faint">
              {formatDexNumber(member.dexNumber)}
            </span>
          </div>
          <p className="shrink-0 truncate text-[11.5px] leading-4 text-muted">
            {member.species ?? `Lv. ${member.level}`}
            {member.species && <span className="text-faint"> · Lv. {member.level}</span>}
          </p>
          <div className="mt-1.5 flex shrink-0 gap-1">
            {member.types.map((type) => (
              <TypeBadge
                key={type}
                type={type}
                variant="solid"
                size="sm"
                className="min-w-0 px-2"
              />
            ))}
          </div>
          <dl className="mt-auto grid gap-[3px] text-[12px] leading-4">
            {member.item && (
              <div className="flex min-w-0 items-center gap-1">
                <dt className="sr-only">Item</dt>
                {/* The sprite lives inside the <dd>: a <dl> group may only hold dt/dd. */}
                <dd className="flex min-w-0 items-center gap-1">
                  <img
                    src={itemSpriteUrl(member.item.slug)}
                    alt=""
                    width={20}
                    height={20}
                    crossOrigin="anonymous"
                    loading="eager"
                    className="-my-0.5 -ml-0.5 size-5 shrink-0 [image-rendering:pixelated]"
                  />
                  <span className="truncate font-medium text-fg">{member.item.name}</span>
                </dd>
              </div>
            )}
            {member.ability && (
              <div className="flex min-w-0 items-center gap-1.5">
                <dt className="text-[9.5px] font-semibold tracking-[0.1em] text-faint uppercase">
                  Abl
                </dt>
                <dd className="truncate text-muted">{member.ability}</dd>
              </div>
            )}
            {member.nature && (
              <div className="flex min-w-0 items-center gap-1.5">
                <dt className="sr-only">Nature</dt>
                <dd className="flex min-w-0 items-baseline gap-1.5">
                  <span className="truncate text-muted">{member.nature.name}</span>
                  {member.nature.plus && (
                    <span className="numeric text-[11px] font-semibold text-accent-text">
                      +{STAT_SHORT_LABELS[member.nature.plus]}
                    </span>
                  )}
                  {member.nature.minus && (
                    <span className="numeric text-[11px] font-semibold text-eff-0">
                      −{STAT_SHORT_LABELS[member.nature.minus]}
                    </span>
                  )}
                </dd>
              </div>
            )}
          </dl>
        </div>

        <dl
          className="grid w-[66px] shrink-0 content-start gap-[2px]"
          aria-label={`Level ${member.level} stats`}
        >
          {STAT_KEYS.map((stat, i) => {
            const value = member.stats[i] ?? 0;
            const boosted = member.nature?.plus === stat;
            const lowered = member.nature?.minus === stat;
            return (
              <div
                key={stat}
                className="relative flex h-[17px] items-center justify-between overflow-hidden rounded-[4px] px-1.5"
              >
                <span
                  aria-hidden
                  className={cn('absolute inset-y-0 left-0 opacity-20', STAT_BG_CLASS[stat])}
                  style={{ width: `${Math.round((value / maxStat) * 100)}%` }}
                />
                <dt className="relative text-[9.5px] font-semibold tracking-[0.06em] text-muted uppercase">
                  {STAT_SHORT_LABELS[stat]}
                </dt>
                <dd
                  className={cn(
                    'relative numeric text-[12px] font-medium',
                    boosted ? 'text-accent-text' : lowered ? 'text-eff-0' : 'text-fg',
                  )}
                >
                  {value}
                </dd>
              </div>
            );
          })}
        </dl>
      </div>

      <ul className="mt-2.5 grid grid-cols-2 gap-1.5" aria-label="Moves">
        {Array.from({ length: 4 }, (_, i) => {
          const move = member.moves[i];
          return move ? (
            <li
              key={move.id}
              data-type={move.type}
              className="flex h-[26px] min-w-0 items-center gap-1.5 rounded-[8px] bg-type-soft pr-1.5 pl-2.5 text-[12px] font-medium text-type-ink shadow-[inset_3px_0_0_var(--type)]"
            >
              <span className="flex-1 truncate">{move.name}</span>
              <CategoryIcon category={move.category} size={12} className="opacity-90" />
            </li>
          ) : (
            <li
              // Empty move slots are positional.
              key={`none-${i}`}
              className="flex h-[26px] items-center rounded-[8px] border border-dashed border-subtle px-2.5 text-[12px] text-faint"
            >
              <span className="sr-only">Empty move slot</span>
              <span aria-hidden>—</span>
            </li>
          );
        })}
      </ul>
    </li>
  );
}

function TeraChip({ type }: { type: TeraType }) {
  const label = type === 'stellar' ? 'Stellar' : typeLabel(type);
  return (
    <span
      data-type={type === 'stellar' ? undefined : type}
      className="absolute bottom-0 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full border border-strong bg-bg/85 py-0.5 pr-2 pl-1 text-[10px] leading-3 font-semibold tracking-[0.06em] whitespace-nowrap text-fg uppercase"
    >
      <span
        aria-hidden
        className={cn(
          'size-3 rotate-45 rounded-[3px]',
          type === 'stellar' ? 'team-card__stellar' : 'bg-type',
        )}
      />
      <span>
        <span className="text-muted">Tera</span> {label}
      </span>
    </span>
  );
}

function EmptySlot({ index }: { index: number }) {
  return (
    <li className="relative flex flex-col items-center justify-center gap-2 rounded-[18px] border border-dashed border-strong/70 text-faint">
      <CardMark muted className="size-9 opacity-25" />
      <span className="text-[12px] font-medium tracking-[0.12em] uppercase">
        Slot {slotLabel(index)} · open
      </span>
    </li>
  );
}

function coverageClass(best: number) {
  if (best >= 2) return 'bg-type';
  if (best >= 1) return 'bg-type/30';
  return 'border border-strong bg-transparent';
}

function CardFooter({
  summary,
  shareHint,
}: {
  summary: CardSummary;
  shareHint?: string | undefined;
}) {
  const total = summary.coverage.length;
  return (
    <footer className="mt-3 flex h-9 items-center gap-6 border-t border-subtle pt-3.5 text-[11px]">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="font-semibold tracking-[0.12em] text-muted uppercase">
          Shared weaknesses
        </span>
        {summary.weaknesses.length === 0 ? (
          <span className="font-medium text-success">None</span>
        ) : (
          <span className="flex gap-1">
            {summary.weaknesses.map(({ type, weak }) => (
              <TypeBadge
                key={type}
                type={type}
                variant="solid"
                size="sm"
                className="min-w-0 px-1.5"
                title={`${weak} members weak`}
              />
            ))}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2.5">
        <span className="font-semibold tracking-[0.12em] text-muted uppercase">Coverage</span>
        <span
          className="flex gap-[3px]"
          role="img"
          aria-label={`Super-effective coverage on ${summary.covered} of ${total} types`}
        >
          {summary.coverage.map(({ type, best }) => (
            <span
              key={type}
              data-type={type}
              title={`${typeLabel(type)}: ${best}×`}
              className={cn('size-3 rounded-[3px]', coverageClass(best))}
            />
          ))}
        </span>
        <span className="numeric font-medium text-fg">
          {summary.covered}
          <span className="text-faint">/{total}</span>
        </span>
      </div>

      <div className="ml-auto flex items-center gap-2 text-muted">
        <span>
          Built with <span className="font-semibold text-fg">Sixfold</span>
        </span>
        {shareHint && (
          <>
            <span aria-hidden className="text-faint">
              ·
            </span>
            <span className="numeric text-faint">{shareHint}</span>
          </>
        )}
      </div>
    </footer>
  );
}

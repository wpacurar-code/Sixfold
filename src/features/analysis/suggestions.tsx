import { PlusIcon } from 'lucide-react';
import { useDeferredValue, useId, useMemo, useState } from 'react';

import {
  createMember,
  MAX_TEAM_SIZE,
  resolvePokemon,
  suggest,
  type GameContext,
  type Reason,
  type Suggestion,
} from '@/domain';
import { useCurrentTeam } from '@/features/teams';
import { cn } from '@/lib/cn';
import { Button, formatDexNumber, Label, Sprite, Switch, toast, TypeBadge, TypeDot } from '@/ui';

import { reasonText, typeSlugByName } from './model';
import { Panel } from './panel';

const LIMIT = 6;

/** Top picks that patch the team's weaknesses and coverage gaps, with one-click add. */
export function Suggestions() {
  const { team, ctx, actions } = useCurrentTeam();
  const switchId = useId();
  const [excludeRestricted, setExcludeRestricted] = useState(true);
  const deferredExclude = useDeferredValue(excludeRestricted);
  const members = team.members;
  const full = members.length >= MAX_TEAM_SIZE;
  const suggestions = useMemo(
    () => suggest(members, ctx, { limit: LIMIT, excludeRestricted: deferredExclude }),
    [members, ctx, deferredExclude],
  );

  const add = (pokemonId: number) => {
    const member = createMember(pokemonId, crypto.randomUUID(), ctx);
    const name = ctx.data.pokemon.get(pokemonId)?.displayName ?? 'Pokémon';
    if (!actions.addMember(member)) {
      toast.error(`Couldn’t add ${name}: the team is full.`);
      return;
    }
    toast.success(`Added ${name}`, {
      action: {
        label: 'Undo',
        onClick: () => {
          actions.removeMember(member.uid);
        },
      },
    });
  };

  return (
    <Panel
      label="Suggestions"
      title="Good fits for this team"
      description={
        full
          ? 'Your team is full. Remove a member in the builder to make room for a suggestion.'
          : 'Ranked by how well they cover the team’s weaknesses and coverage gaps.'
      }
      actions={
        <div className="flex items-center gap-2">
          <Switch
            id={switchId}
            checked={excludeRestricted}
            onCheckedChange={setExcludeRestricted}
          />
          <Label htmlFor={switchId}>Exclude legendaries</Label>
        </div>
      }
    >
      {suggestions.length === 0 ? (
        <p className="rounded-md border border-dashed border-strong px-4 py-8 text-center text-sm text-muted">
          Nothing to suggest for this game yet.
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {suggestions.map((suggestion) => (
            <SuggestionCard
              key={suggestion.pokemonId}
              suggestion={suggestion}
              ctx={ctx}
              disabled={full}
              onAdd={add}
            />
          ))}
        </ul>
      )}
    </Panel>
  );
}

function ReasonChip({ reason, ctx }: { reason: Reason; ctx: GameContext }) {
  const type =
    reason.kind === 'stats' ? undefined : typeSlugByName(ctx.data.typeChart, reason.type);
  return (
    <li
      data-type={type}
      className={cn(
        'inline-flex h-6 items-center gap-1.5 rounded-sm px-2 text-xs font-medium',
        type ? 'bg-type-soft text-type-ink' : 'bg-surface-2 text-muted',
      )}
    >
      {type && <TypeDot type={type} decorative />}
      {reasonText(reason)}
    </li>
  );
}

function SuggestionCard({
  suggestion,
  ctx,
  disabled,
  onAdd,
}: {
  suggestion: Suggestion;
  ctx: GameContext;
  disabled: boolean;
  onAdd: (pokemonId: number) => void;
}) {
  const entry = ctx.data.pokemon.get(suggestion.pokemonId);
  if (!entry) return null;
  const { types } = resolvePokemon(entry, ctx.game);
  return (
    <li className="flex gap-3 rounded-md border border-subtle bg-surface-2/50 p-3">
      <div data-type={types[0]} className="relative grid size-20 shrink-0 place-items-center">
        <span aria-hidden className="absolute inset-1 rounded-full bg-type-soft" />
        <Sprite pokemonId={entry.id} alt="" size={76} className="relative" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-base font-semibold text-fg">{entry.displayName}</p>
            <p className="numeric text-xs text-faint">{formatDexNumber(entry.nationalDex)}</p>
          </div>
          <Button
            size="sm"
            variant="primary"
            disabled={disabled}
            onClick={() => {
              onAdd(entry.id);
            }}
            aria-label={`Add ${entry.displayName} to the team`}
            title={disabled ? 'The team is full' : undefined}
          >
            <PlusIcon aria-hidden />
            Add
          </Button>
        </div>
        <div className="flex gap-1">
          {types.map((type) => (
            <TypeBadge key={type} type={type} size="sm" />
          ))}
        </div>
        <ul aria-label="Why" className="flex flex-wrap gap-1">
          {suggestion.reasons.map((reason) => (
            <ReasonChip key={reasonText(reason)} reason={reason} ctx={ctx} />
          ))}
        </ul>
      </div>
    </li>
  );
}

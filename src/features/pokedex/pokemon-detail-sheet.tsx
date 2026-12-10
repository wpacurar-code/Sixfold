import { CheckIcon, PlusIcon, SparklesIcon, XIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import type { PokemonEntry } from '@/data/schema';
import { useSpeciesText } from '@/data/hooks';
import { dexNumber, resolvePokemon, type GameContext } from '@/domain';
import {
  Button,
  DexNumber,
  IconButton,
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetTitle,
  Skeleton,
  Sprite,
  TypeBadge,
} from '@/ui';

import {
  AbilityList,
  BaseStats,
  DetailSection,
  EvolutionLine,
  Measurements,
  TypeDefenses,
} from './detail-sections';
import {
  abilityList,
  defenseGroups,
  evolutionStages,
  formatHeight,
  formatWeight,
} from './pokemon-info';

export interface PokemonDetailSheetProps {
  /** The Pokémon shown; `null` closes the sheet. */
  readonly pokemonId: number | null;
  readonly ctx: GameContext;
  readonly onTeam: ReadonlySet<number>;
  readonly teamFull: boolean;
  readonly onOpenChange: (open: boolean) => void;
  /** Switch the sheet to another Pokémon (from the evolution line). */
  readonly onSelect: (entry: PokemonEntry) => void;
  readonly onAdd: (entry: PokemonEntry) => void;
  /** Where focus goes when the sheet closes (the grid). */
  readonly onReturnFocus?: () => void;
}

/**
 * Everything about one Pokémon in the team's game: artwork (with shiny), genus and Pokédex
 * entry, base stats, abilities, evolution line, type defenses and size. Focus moves to the
 * name on open and on every switch, and returns to the grid on close.
 */
export function PokemonDetailSheet({
  pokemonId,
  ctx,
  onTeam,
  teamFull,
  onOpenChange,
  onSelect,
  onAdd,
  onReturnFocus,
}: PokemonDetailSheetProps) {
  const entry = pokemonId === null ? undefined : ctx.data.pokemon.get(pokemonId);
  return (
    <Sheet open={entry !== undefined} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        showClose={false}
        className="w-[min(30rem,calc(100%-1.5rem))] gap-0 p-0"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
        }}
        onCloseAutoFocus={(event) => {
          if (onReturnFocus) {
            event.preventDefault();
            onReturnFocus();
          }
        }}
      >
        {entry && (
          <DetailBody
            key={entry.id}
            entry={entry}
            ctx={ctx}
            onTeam={onTeam.has(entry.id)}
            teamFull={teamFull}
            onSelect={onSelect}
            onAdd={onAdd}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

function DetailBody({
  entry,
  ctx,
  onTeam,
  teamFull,
  onSelect,
  onAdd,
}: {
  entry: PokemonEntry;
  ctx: GameContext;
  onTeam: boolean;
  teamFull: boolean;
  onSelect: (entry: PokemonEntry) => void;
  onAdd: (entry: PokemonEntry) => void;
}) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [shiny, setShiny] = useState(false);
  const resolved = resolvePokemon(entry, ctx.game);
  const { number } = dexNumber(entry, ctx);
  const primary = resolved.types[0];
  const abilities = abilityList(resolved.abilities, ctx);

  // Mounted per Pokémon (keyed), so this runs on open and on every evolution-line switch.
  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  return (
    <>
      <div className="flex-1 overflow-y-auto overscroll-contain">
        {/* Zero-height sticky row: the close button stays reachable while the content scrolls. */}
        <div className="sticky top-0 z-10 h-0">
          <SheetClose asChild>
            <IconButton
              label="Close"
              icon={<XIcon />}
              size="sm"
              tooltipSide="left"
              className="absolute top-3 right-3 bg-overlay/80 backdrop-blur-sm"
            />
          </SheetClose>
        </div>
        <header
          data-type={primary}
          className="relative flex flex-col items-center gap-3 border-b border-subtle bg-[radial-gradient(120%_90%_at_50%_0%,color-mix(in_oklch,var(--type)_22%,transparent),transparent_70%)] px-6 pt-10 pb-5"
        >
          <IconButton
            label={shiny ? 'Show regular colours' : 'Show shiny colours'}
            aria-pressed={shiny}
            icon={<SparklesIcon />}
            size="sm"
            variant={shiny ? 'secondary' : 'ghost'}
            onClick={() => {
              setShiny((value) => !value);
            }}
            className="absolute top-4 left-4"
          />
          <Sprite
            pokemonId={entry.id}
            alt={shiny ? `Shiny ${entry.displayName}` : entry.displayName}
            size={176}
            shiny={shiny}
            className="drop-shadow-[0_8px_16px_color-mix(in_oklch,var(--type)_30%,transparent)]"
          />
          <div className="flex flex-col items-center gap-1 text-center">
            <DexNumber value={number} />
            <SheetTitle
              ref={titleRef}
              tabIndex={-1}
              className="text-xl font-semibold tracking-heading outline-none"
            >
              {entry.displayName}
            </SheetTitle>
            <SpeciesGenus speciesId={entry.speciesId} name={entry.displayName} />
            <div className="mt-1 flex gap-1.5">
              {resolved.types.map((type) => (
                <TypeBadge key={type} type={type} />
              ))}
            </div>
          </div>
        </header>
        <div className="flex flex-col gap-7 px-6 py-6">
          <SpeciesFlavor speciesId={entry.speciesId} />
          <DetailSection title="Base stats">
            <BaseStats stats={resolved.stats} name={entry.displayName} />
          </DetailSection>
          {abilities.length > 0 && (
            <DetailSection title="Abilities">
              <AbilityList abilities={abilities} />
            </DetailSection>
          )}
          <DetailSection title="Evolution">
            <EvolutionLine
              stages={evolutionStages(entry, ctx)}
              currentId={entry.id}
              onSelect={onSelect}
            />
          </DetailSection>
          <DetailSection title="Type defenses">
            <TypeDefenses groups={defenseGroups(resolved.types, ctx)} />
          </DetailSection>
          <DetailSection title="Size">
            <Measurements
              items={[
                ['Height', formatHeight(entry.heightDm)],
                ['Weight', formatWeight(entry.weightHg)],
              ]}
            />
          </DetailSection>
        </div>
      </div>
      <SheetFooter className="mt-0 border-t border-subtle bg-overlay px-6 py-4">
        <Button
          variant="primary"
          size="lg"
          disabled={teamFull}
          onClick={() => {
            onAdd(entry);
          }}
        >
          <PlusIcon aria-hidden />
          {teamFull ? 'Team is full' : 'Add to team'}
        </Button>
        {onTeam && (
          <p className="flex items-center justify-center gap-1.5 text-xs text-muted">
            <CheckIcon aria-hidden className="size-3.5 text-success" />
            Already on your team
          </p>
        )}
      </SheetFooter>
    </>
  );
}

function SpeciesGenus({ speciesId, name }: { speciesId: number; name: string }) {
  const { data, isPending } = useSpeciesText();
  if (isPending) {
    return (
      <>
        <Skeleton className="h-4 w-28" />
        <SheetDescription className="sr-only">{name}</SheetDescription>
      </>
    );
  }
  const genus = data?.[String(speciesId)]?.genus;
  return (
    <SheetDescription className={genus ? 'text-sm' : 'sr-only'}>
      {genus ?? `${name} details`}
    </SheetDescription>
  );
}

function SpeciesFlavor({ speciesId }: { speciesId: number }) {
  const { data, isPending, isError } = useSpeciesText();
  if (isPending) {
    return (
      <div aria-hidden className="flex flex-col gap-2">
        <Skeleton className="h-3.5 w-full" />
        <Skeleton className="h-3.5 w-11/12" />
        <Skeleton className="h-3.5 w-2/3" />
      </div>
    );
  }
  const text = isError ? undefined : data[String(speciesId)]?.flavorText;
  if (!text) return null;
  return <p className="text-base text-pretty text-muted">{text}</p>;
}

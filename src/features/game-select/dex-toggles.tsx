import { useId } from 'react';

import type { GameDex } from '@/data/schema';
import { cn } from '@/lib/cn';
import { Label, SectionLabel, Switch, ToggleGroup, ToggleGroupItem } from '@/ui';

export interface DexTogglesProps {
  /** The game's regional dexes, DLC dexes included (`dlc` names the expansion). */
  dexes: readonly GameDex[];
  /** Selected dex slugs. Empty means "no dex filter". */
  value: readonly string[];
  onChange: (value: string[]) => void;
  /** Whether Pokémon obtainable only by transfer (no regional dex number) are shown. */
  includeTransfers: boolean;
  onIncludeTransfersChange: (value: boolean) => void;
  className?: string;
}

/**
 * Presentational dex filter: one chip per regional dex (DLC dexes labelled with their
 * expansion) and a switch for transfer-only Pokémon. State lives with the caller (the URL).
 */
export function DexToggles({
  dexes,
  value,
  onChange,
  includeTransfers,
  onIncludeTransfersChange,
  className,
}: DexTogglesProps) {
  const labelId = useId();
  const switchId = useId();
  const hintId = useId();
  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {dexes.length > 0 && (
        <div className="flex flex-col gap-2">
          <SectionLabel id={labelId}>Pokédex</SectionLabel>
          <ToggleGroup
            type="multiple"
            aria-labelledby={labelId}
            value={[...value]}
            onValueChange={onChange}
          >
            {dexes.map((dex) => (
              <ToggleGroupItem
                key={dex.slug}
                value={dex.slug}
                className="h-auto min-h-8 flex-col items-start gap-0 py-1 leading-tight"
              >
                <span>{dex.name}</span>
                {dex.dlc && <span className="text-2xs font-normal text-faint">{dex.dlc}</span>}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
      )}
      <div className="flex items-start gap-2.5">
        <Switch
          id={switchId}
          checked={includeTransfers}
          onCheckedChange={onIncludeTransfersChange}
          aria-describedby={hintId}
          className="mt-0.5"
        />
        <div className="flex flex-col gap-0.5">
          <Label htmlFor={switchId}>Transfer only</Label>
          <span id={hintId} className="text-xs text-muted">
            Include Pokémon you can only bring in from another game.
          </span>
        </div>
      </div>
    </div>
  );
}

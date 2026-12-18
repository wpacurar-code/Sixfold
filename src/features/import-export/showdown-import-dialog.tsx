import { ClipboardPasteIcon, FileInputIcon, TriangleAlertIcon } from 'lucide-react';
import { useDeferredValue, useId, useMemo, useState } from 'react';

import {
  MAX_PASTE_LENGTH,
  parseShowdown,
  type GameContext,
  type ParsedMember,
  type Team,
} from '@/domain';
import { bindTeamActions, getTeam, useTeamsStore } from '@/features/teams';
import { cn } from '@/lib/cn';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Label,
  SectionLabel,
  SegmentedControl,
  Sprite,
  Textarea,
  toast,
  TypeDot,
} from '@/ui';

import { planImport, roomFor, type ImportMode } from './merge';

export interface ShowdownImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  team: Team;
  ctx: GameContext;
}

const PLACEHOLDER = `Garchomp @ Choice Scarf
Ability: Rough Skin
EVs: 252 Atk / 4 SpD / 252 Spe
Jolly Nature
- Earthquake
- Outrage`;

/** Same members in the same order, compared by value (a later edit makes new objects). */
const sameMembers = (a: readonly unknown[], b: readonly unknown[]) =>
  JSON.stringify(a) === JSON.stringify(b);

const canReadClipboard = () =>
  'clipboard' in navigator && typeof navigator.clipboard.readText === 'function';

/**
 * Paste Showdown text, preview what it parses to (with warnings), then replace the team or add
 * to it. Applying offers an undo toast.
 */
export function ShowdownImportDialog({ open, onOpenChange, team, ctx }: ShowdownImportDialogProps) {
  const textId = useId();
  const previewId = useId();
  const limitId = useId();
  const [text, setText] = useState('');
  const room = roomFor(team.members);
  const [mode, setMode] = useState<ImportMode>(team.members.length === 0 ? 'replace' : 'add');
  const effectiveMode: ImportMode = room === 0 ? 'replace' : mode;
  const atLimit = text.length >= MAX_PASTE_LENGTH;
  const deferredText = useDeferredValue(text);
  const result = useMemo(() => parseShowdown(deferredText, ctx), [deferredText, ctx]);
  const plan = planImport(team.members, result.members, effectiveMode, () => '');

  const close = () => {
    onOpenChange(false);
    setText('');
  };

  const apply = () => {
    const live = parseShowdown(text, ctx);
    const final = planImport(team.members, live.members, effectiveMode);
    if (final.imported === 0) return;
    const previous = team.members;
    const actions = bindTeamActions(team.id);
    actions.replaceMembers(final.members);
    toast.success(
      effectiveMode === 'replace'
        ? `Team replaced with ${final.imported} Pokémon`
        : `Added ${final.imported} Pokémon`,
      {
        description:
          final.dropped > 0 ? `${final.dropped} did not fit: a team holds six.` : undefined,
        action: {
          label: 'Undo',
          onClick: () => {
            // Only undo while the team is exactly what the import made; never wipe later edits.
            const current = getTeam(useTeamsStore.getState().teams, team.id)?.members;
            if (current && sameMembers(current, final.members)) {
              actions.replaceMembers(previous);
            } else {
              toast.info("The import can't be undone", {
                description: 'The team has changed since then.',
              });
            }
          },
        },
      },
    );
    close();
  };

  const paste = async () => {
    try {
      setText((await navigator.clipboard.readText()).slice(0, MAX_PASTE_LENGTH));
    } catch {
      toast.error('Clipboard access was blocked. Paste with Ctrl+V instead.');
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) onOpenChange(true);
        else close();
      }}
    >
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileInputIcon aria-hidden className="size-5 text-accent-text" />
            Import from Showdown
          </DialogTitle>
          <DialogDescription>
            Paste a team or single sets exported from Pokémon Showdown. Names are matched for{' '}
            {ctx.game.name}; anything unrecognised is listed below.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
          <div className="grid content-start gap-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor={textId}>Showdown text</Label>
              {canReadClipboard() && (
                <Button variant="ghost" size="sm" onClick={() => void paste()}>
                  <ClipboardPasteIcon aria-hidden />
                  Paste
                </Button>
              )}
            </div>
            <Textarea
              id={textId}
              value={text}
              onChange={(event) => {
                setText(event.target.value);
              }}
              placeholder={PLACEHOLDER}
              rows={14}
              maxLength={MAX_PASTE_LENGTH}
              spellCheck={false}
              aria-describedby={atLimit ? `${limitId} ${previewId}` : previewId}
              className="[field-sizing:fixed] max-h-[45dvh] min-h-64 resize-none numeric text-sm leading-relaxed"
            />
            {atLimit && (
              <p id={limitId} role="status" className="text-xs text-warning">
                Text is limited to {MAX_PASTE_LENGTH.toLocaleString('en-US')} characters; anything
                longer was cut. Six full sets need about 2,000.
              </p>
            )}
          </div>

          <section
            id={previewId}
            aria-label="Import preview"
            aria-live="polite"
            className="grid content-start gap-3"
          >
            <SectionLabel>Preview · {result.members.length} Pokémon</SectionLabel>
            {result.members.length === 0 ? (
              <p className="rounded-lg border border-dashed border-strong px-4 py-8 text-center text-sm text-muted">
                {text.trim() === ''
                  ? 'Paste text to see what will be imported.'
                  : 'No Pokémon recognised yet.'}
              </p>
            ) : (
              <ul className="grid gap-1.5">
                {result.members.map((member, index) => (
                  <PreviewRow
                    // Parsed members have no identity yet; their position is stable per parse.
                    key={index}
                    member={member}
                    ctx={ctx}
                    excluded={index >= plan.imported}
                  />
                ))}
              </ul>
            )}
            {result.warnings.length > 0 && (
              <div className="rounded-lg border border-subtle bg-warning-soft/60 p-3">
                <p className="flex items-center gap-1.5 text-sm font-medium text-warning">
                  <TriangleAlertIcon aria-hidden className="size-4" />
                  {result.warnings.length === 1
                    ? '1 warning'
                    : `${result.warnings.length} warnings`}
                </p>
                <ul className="mt-1.5 grid max-h-32 gap-1 overflow-y-auto text-xs text-fg">
                  {result.warnings.map((warning, index) => (
                    <li key={index}>{warning}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>

        <DialogFooter className="items-center sm:justify-between">
          <SegmentedControl<ImportMode>
            aria-label="Import mode"
            size="sm"
            value={effectiveMode}
            onValueChange={setMode}
            options={[
              { value: 'replace', label: 'Replace team' },
              {
                value: 'add',
                label: room === 0 ? 'Add (team full)' : `Add to team (${room} free)`,
                disabled: room === 0,
              },
            ]}
          />
          <Button variant="primary" disabled={plan.imported === 0} onClick={apply}>
            {plan.imported === 0
              ? 'Import'
              : effectiveMode === 'replace'
                ? `Replace with ${plan.imported} Pokémon`
                : `Add ${plan.imported} Pokémon`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PreviewRow({
  member,
  ctx,
  excluded,
}: {
  member: ParsedMember;
  ctx: GameContext;
  excluded: boolean;
}) {
  const entry = ctx.data.pokemon.get(member.pokemonId);
  const species = entry?.displayName ?? `#${member.pokemonId}`;
  const name = member.nickname ?? species;
  const item = member.itemId === null ? null : ctx.data.items.get(member.itemId)?.name;
  const moves = member.moves.filter((m) => m !== null).length;
  return (
    <li
      className={cn(
        'flex items-center gap-3 rounded-md border border-subtle bg-surface px-2 py-1.5',
        excluded && 'opacity-45',
      )}
    >
      <Sprite pokemonId={member.battleFormId ?? member.pokemonId} alt="" size={36} />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 truncate text-sm font-medium text-fg">
          {name}
          {entry?.types.map((type) => (
            <TypeDot key={type} type={type} decorative />
          ))}
        </p>
        <p className="truncate text-xs text-muted">
          {[name === species ? null : species, `Lv ${member.level}`, item, `${moves}/4 moves`]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
      {excluded && <span className="text-xs text-muted">No room</span>}
    </li>
  );
}

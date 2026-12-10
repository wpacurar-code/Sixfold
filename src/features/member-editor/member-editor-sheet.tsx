import { InfoIcon } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import type { StatTuple } from '@/data/schema';
import {
  battlingEntry,
  calcStats,
  defaultIvs,
  getNature,
  resolvePokemon,
  validateMember,
  type GameContext,
  type NatureSlug,
  type TeamMember,
} from '@/domain';
import { useCurrentTeam, type MemberPatch } from '@/features/teams';
import { cn } from '@/lib/cn';
import { Badge, Sheet, SheetContent, SheetDescription, SheetTitle, Sprite } from '@/ui';

import { AbilityPicker } from './ability-picker';
import { EditorHero } from './editor-hero';
import {
  editorSections,
  missingFeaturesNote,
  natureEffectLabel,
  natureMarks,
  sectionDomId,
  sectionForField,
  type EditorSectionId,
} from './editor-model';
import { ItemPicker } from './item-picker';
import { MoveSlots } from './move-slots';
import { NatureGrid } from './nature-grid';
import { SectionNav } from './section-nav';
import { useActiveSection } from './use-active-section';
import { StatEditor } from './stat-editor';
import { TeraPicker } from './tera-picker';
import { ValidationSummary } from './validation-summary';

export interface MemberEditorSheetProps {
  /** Uid of the member being edited; `undefined` closes the sheet. */
  readonly uid: string | undefined;
  readonly onOpenChange: (open: boolean) => void;
}

/**
 * The full member editor in a large right sheet (full screen on phones). Every field is
 * gen-aware: controls the game lacks are hidden with a one-line explanation. Edits go straight
 * to the team store (`actions.updateMember`), so undo/redo works globally.
 *
 * An unknown `uid` (a removed member, a stale link) closes the sheet via `onOpenChange(false)`.
 */
export function MemberEditorSheet({ uid, onOpenChange }: MemberEditorSheetProps) {
  const { team, ctx, actions } = useCurrentTeam();
  const member = uid === undefined ? undefined : team.members.find((m) => m.uid === uid);
  // Keep rendering the last member while the sheet animates closed.
  const [shown, setShown] = useState(member);
  if (member && member !== shown) setShown(member);

  const missing = uid !== undefined && member === undefined;
  useEffect(() => {
    if (missing) onOpenChange(false);
  }, [missing, onOpenChange]);

  const onChange = useCallback(
    (patch: MemberPatch) => {
      if (shown) actions.updateMember(shown.uid, patch);
    },
    [actions, shown],
  );

  return (
    <Sheet open={member !== undefined} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        onOpenAutoFocus={(event) => {
          // Land on the dialog itself: no stray focus ring on the first nav button, and the
          // next Tab still enters the editor at the top.
          event.preventDefault();
          if (event.currentTarget instanceof HTMLElement) event.currentTarget.focus();
        }}
        className="w-full max-w-none gap-0 border-l-0 p-0 sm:w-[min(45rem,calc(100%-2rem))] sm:border-l"
      >
        {shown ? (
          <EditorBody member={shown} ctx={ctx} onChange={onChange} />
        ) : (
          <>
            <SheetTitle className="sr-only">Edit Pokémon</SheetTitle>
            <SheetDescription className="sr-only">No Pokémon selected.</SheetDescription>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

const ZERO_EVS: StatTuple = [0, 0, 0, 0, 0, 0];

interface EditorBodyProps {
  readonly member: TeamMember;
  readonly ctx: GameContext;
  readonly onChange: (patch: MemberPatch) => void;
}

function EditorBody({ member, ctx, onChange }: EditorBodyProps) {
  const { game } = ctx;
  const { features } = game;
  const system = features.statSystem;
  const scrollRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();
  const [previewNature, setPreviewNature] = useState<NatureSlug | null>(null);
  const [previewEvs, setPreviewEvs] = useState<StatTuple | undefined>(undefined);

  const issues = useMemo(() => validateMember(member, ctx), [member, ctx]);
  const sections = useMemo(() => editorSections(game), [game]);
  const activeSection = useActiveSection(scrollRef, sections);
  const errorSections = useMemo(
    () =>
      new Set(issues.filter((i) => i.severity === 'error').map((i) => sectionForField(i.field))),
    [issues],
  );

  const entry = ctx.data.pokemon.get(member.pokemonId);
  const battling = battlingEntry(member, ctx) ?? entry;

  const jump = useCallback(
    (section: EditorSectionId) => {
      const node = scrollRef.current?.querySelector<HTMLElement>(`#${sectionDomId(section)}`);
      if (!node) return;
      node.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
      node.querySelector<HTMLElement>('[data-section-heading]')?.focus({ preventScroll: true });
    },
    [reduceMotion],
  );

  if (!entry || !battling) {
    return (
      <div className="flex flex-col gap-2 p-6">
        <SheetTitle>Unknown Pokémon</SheetTitle>
        <SheetDescription>
          This member refers to Pokémon #{member.pokemonId}, which isn't in the data. Remove it from
          the team and add it again.
        </SheetDescription>
      </div>
    );
  }

  const resolved = resolvePokemon(battling, game);
  const nature = features.natures ? (previewNature ?? member.nature) : null;
  const statInput = { ...member, nature, evs: previewEvs ?? member.evs };
  const finalStats = calcStats(resolved.stats, statInput, system);
  const baselineStats = calcStats(
    resolved.stats,
    {
      level: member.level,
      evs: ZERO_EVS,
      ivs: defaultIvs(system),
      nature: null,
    },
    system,
  );
  const marks = natureMarks(nature);
  const title = member.nickname ?? entry.displayName;
  const fieldProps = { member, ctx, onChange, issues };
  const missingNote = missingFeaturesNote(game);
  const shownSlug = previewNature ?? member.nature;
  const shownNature = shownSlug === null ? null : getNature(shownSlug);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex flex-col gap-1 border-b border-subtle bg-overlay px-4 pt-4 sm:px-6">
        <div className="flex items-center gap-3 pr-10">
          <Sprite
            pokemonId={battling.id}
            shiny={member.shiny}
            alt=""
            size={44}
            className="rounded-lg bg-surface-2"
          />
          <div className="flex min-w-0 flex-col">
            <SheetTitle className="truncate text-lg leading-tight">{title}</SheetTitle>
            <SheetDescription className="truncate text-sm">
              {member.nickname ? `${entry.displayName} · ` : ''}
              {game.name}
            </SheetDescription>
          </div>
          {errorSections.size > 0 && (
            <Badge variant="danger" className="ml-auto">
              {issues.filter((i) => i.severity === 'error').length} to fix
            </Badge>
          )}
        </div>
        <SectionNav
          sections={sections}
          active={activeSection}
          errorSections={errorSections}
          onJump={jump}
        />
      </header>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="flex flex-col gap-10 px-4 pt-5 pb-16 sm:px-6">
          <ValidationSummary issues={issues} onJump={jump} />

          <EditorSection id="overview" index={1} title="Overview">
            {missingNote && <MutedNote>{missingNote}</MutedNote>}
            <EditorHero
              {...fieldProps}
              entry={entry}
              battling={battling}
              types={resolved.types}
              baseStats={resolved.stats}
              finalStats={finalStats}
              baselineStats={baselineStats}
              natureMarks={marks}
              system={system}
            />
            {features.abilities && <AbilityPicker {...fieldProps} entry={entry} />}
            {features.heldItems && <ItemPicker {...fieldProps} entry={entry} />}
          </EditorSection>

          <EditorSection id="moves" index={2} title="Moves">
            <MoveSlots {...fieldProps} />
          </EditorSection>

          <EditorSection id="stats" index={3} title="Stats">
            {features.natures && (
              <div className="flex flex-col gap-2">
                <NatureGrid
                  value={member.nature}
                  onChange={(slug) => {
                    onChange({ nature: slug });
                  }}
                  onPreview={setPreviewNature}
                />
                <p aria-live="polite" className="min-h-5 text-sm text-muted">
                  {shownNature ? (
                    <>
                      <span className="font-medium text-fg">{shownNature.name}</span>
                      {' · '}
                      {natureEffectLabel(shownNature)}
                      {previewNature !== null && previewNature !== member.nature && (
                        <span className="text-faint"> (preview)</span>
                      )}
                    </>
                  ) : (
                    'No nature set: stats are neutral.'
                  )}
                </p>
              </div>
            )}
            <StatEditor
              {...fieldProps}
              baseStats={resolved.stats}
              finalStats={finalStats}
              natureMarks={marks}
              previewEvs={previewEvs}
              onPreviewEvs={setPreviewEvs}
            />
          </EditorSection>

          {features.tera && (
            <EditorSection id="details" index={4} title="Details">
              <TeraPicker {...fieldProps} />
            </EditorSection>
          )}
        </div>
      </div>
    </div>
  );
}

function EditorSection({
  id,
  index,
  title,
  children,
}: {
  id: EditorSectionId;
  index: number;
  title: string;
  children: ReactNode;
}) {
  const headingId = `${sectionDomId(id)}-heading`;
  return (
    <section id={sectionDomId(id)} aria-labelledby={headingId} className="flex flex-col gap-5">
      <h3
        id={headingId}
        data-section-heading
        tabIndex={-1}
        className="flex items-center gap-3 text-sm font-semibold tracking-label text-fg uppercase outline-none focus-visible:outline-2"
      >
        <span aria-hidden className="numeric text-xs text-faint">
          {String(index).padStart(2, '0')}
        </span>
        {title}
        <span aria-hidden className="h-px flex-1 bg-subtle" />
      </h3>
      {children}
    </section>
  );
}

function MutedNote({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn('-mt-2 flex items-start gap-2 text-sm text-muted', className)}>
      <InfoIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-faint" />
      {children}
    </p>
  );
}

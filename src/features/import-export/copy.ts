import { serializeShowdown, type GameContext, type Team } from '@/domain';
import { writeClipboardText } from '@/features/share';
import { toast } from '@/ui';

/** Copies the team as Showdown text; with `hint`, explains how to load it in Showdown. */
export async function copyShowdownText(
  team: Pick<Team, 'members'>,
  ctx: GameContext,
  hint = false,
): Promise<void> {
  const text = serializeShowdown(team.members, ctx.data, ctx);
  if (text.trim() === '') {
    toast.info('Add a Pokémon first: there is nothing to export yet.');
    return;
  }
  const ok = await writeClipboardText(text);
  if (!ok) {
    toast.error('Could not copy. Use “Export to Showdown…” and copy the text manually.');
    return;
  }
  toast.success(hint ? 'Copied for Showdown' : 'Showdown text copied', {
    description: hint
      ? 'In Pokémon Showdown: Teambuilder → New team → Import from text, then paste.'
      : undefined,
  });
}

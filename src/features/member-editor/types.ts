import type { StatTuple } from '@/data/schema';
import type { GameContext, Issue, NatureSlug, TeamMember } from '@/domain';
import type { MemberPatch } from '@/features/teams';

/** What every editor section receives. */
export interface EditorFieldProps {
  readonly member: TeamMember;
  readonly ctx: GameContext;
  /** Applies a patch through `actions.updateMember` (one undo step). */
  readonly onChange: (patch: MemberPatch) => void;
  /** Validation issues of this member. */
  readonly issues: readonly Issue[];
}

/** Uncommitted values shown while hovering a nature or dragging an EV slider. */
export interface StatPreview {
  readonly nature?: NatureSlug | null;
  readonly evs?: StatTuple;
}

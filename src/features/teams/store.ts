/**
 * The saved-teams store: the user's only durable data.
 *
 * - Persisted to localStorage under `sixfold:teams` with versioned migrations (`migrations.ts`).
 * - Every team is validated with `TeamSchema` on rehydrate. Invalid teams are moved to
 *   `sixfold:teams:quarantine` instead of being deleted (once per distinct content), and the
 *   cleaned state is saved straight away; unreadable JSON resets to an empty store; neither can
 *   crash the app. The UI reports both through `recovery`.
 * - Data saved by a newer build is never overwritten: storage turns read-only until it holds
 *   data this build can read again, and the UI says so.
 * - A failed write (quota, privacy mode) keeps the app working in memory, with one toast.
 * - Undo/redo via zundo, limited to `teams` and `order`.
 *
 * Mutations are synchronous and immutable, bump the team's `updatedAt`, and are no-ops (no
 * history entry, no write) when nothing would change.
 */
import { temporal } from 'zundo';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

import {
  createTeam as buildTeam,
  MAX_TEAM_SIZE,
  normalizeMemberForGame,
  stripControlChars,
  TeamSchema,
  type SharedTeam,
  type Team,
  type TeamMember,
} from '@/domain';
import type { Game } from '@/data/schema';
import { toast } from '@/ui';

import {
  emptyTeamsState,
  getTeam,
  migrateTeamsState,
  sanitizeTeamsState,
  TEAMS_STORE_VERSION,
  type PersistedTeams,
  type RejectedTeam,
} from './migrations';

export const TEAMS_STORAGE_KEY = 'sixfold:teams';
export const TEAMS_QUARANTINE_KEY = 'sixfold:teams:quarantine';
export const MAX_TEAM_NAME_LENGTH = TeamSchema.shape.name.maxLength ?? 48;
/** Quarantine keeps the most recent entries only, so it cannot grow without bound. */
const MAX_QUARANTINE_ENTRIES = 20;
const HISTORY_LIMIT = 50;

export type MemberPatch = Partial<Omit<TeamMember, 'uid'>>;

/** What rehydration had to set aside; shown once as a toast, then dismissed. */
export interface StorageRecovery {
  /** Teams that failed validation and were quarantined. */
  readonly quarantined: number;
  /** The whole saved value was unreadable (not JSON, or from an unknown version). */
  readonly corrupt: boolean;
  /**
   * The saved teams come from a newer version of Sixfold: they are left untouched and nothing
   * is saved from this tab until it is reloaded with the newer build.
   */
  readonly readOnly?: boolean;
}

export interface TeamsActions {
  /** Create an empty team and return its id. */
  createTeam: (input: { name: string; game: string }) => string;
  renameTeam: (teamId: string, name: string) => void;
  /** Remove a team; returns it (with its list position) so the caller can offer undo. */
  deleteTeam: (teamId: string) => DeletedTeam | null;
  /** Put back a team returned by `deleteTeam`, timestamps untouched. */
  restoreTeam: (deleted: DeletedTeam) => void;
  /** Copy a team (fresh member uids) right after the original; returns the new id. */
  duplicateTeam: (teamId: string) => string | null;
  /**
   * Switch a team's game. Pass the `Game` (not just its slug) to also bring the members' stored
   * values in line with its stat system (Gen 1/2 DVs, see `normalizeMemberForGame`).
   */
  setGame: (teamId: string, game: string | Game) => void;
  /** Append a member. Returns false when the team is full or the uid is taken. */
  addMember: (teamId: string, member: TeamMember) => boolean;
  updateMember: (teamId: string, uid: string, patch: MemberPatch) => void;
  /** Remove a member; returns it so the caller can offer undo. */
  removeMember: (teamId: string, uid: string) => TeamMember | null;
  moveMember: (teamId: string, from: number, to: number) => void;
  /** Replace all members (first six are kept). */
  replaceMembers: (teamId: string, members: readonly TeamMember[]) => void;
  /**
   * Save a shared or imported team as a new team; returns its id. Pass the team's `Game` to
   * normalise the members for its stat system.
   */
  importTeam: (shared: SharedTeam, game?: Game) => string;
  dismissRecovery: () => void;
}

export interface DeletedTeam {
  readonly team: Team;
  readonly index: number;
}

export interface TeamsState extends PersistedTeams, TeamsActions {
  /** Not persisted, not tracked by undo. */
  recovery: StorageRecovery | null;
}

type TrackedState = Pick<TeamsState, 'teams' | 'order'>;

const newId = (): string => crypto.randomUUID();
const now = (): string => new Date().toISOString();

/** Collapse whitespace, drop control characters, trim and clamp to the schema limit; `fallback` when nothing is left. */
export function normalizeTeamName(name: string, fallback = 'Untitled team'): string {
  // Whitespace (newlines, tabs) collapses to one space first; other control chars are dropped.
  const clean = stripControlChars(name.replace(/\s+/g, ' '))
    .trim()
    .slice(0, MAX_TEAM_NAME_LENGTH)
    .trim();
  return clean.length > 0 ? clean : fallback;
}

/**
 * Strips control and bidi-override characters from a nickname (no trim: the editor writes on
 * every keystroke and trims on blur). Returns the same object when nothing changes.
 */
function cleanNickname<T extends { nickname?: string | null }>(member: T): T {
  const { nickname } = member;
  if (typeof nickname !== 'string') return member;
  const clean = stripControlChars(nickname);
  return clean === nickname ? member : { ...member, nickname: clean };
}

const withFreshUids = (members: readonly TeamMember[]): TeamMember[] =>
  members.slice(0, MAX_TEAM_SIZE).map((member) => ({ ...cleanNickname(member), uid: newId() }));

// ---------------------------------------------------------------------------------------------
// Storage: a localStorage adapter that never throws and sets unreadable data aside
// ---------------------------------------------------------------------------------------------

interface QuarantineEntry {
  at: string;
  reason: string;
  data: unknown;
}

function getLocalStorage(): Storage | null {
  try {
    return globalThis.localStorage;
  } catch {
    // Access itself can throw (sandboxed iframes, some privacy modes).
    return null;
  }
}

/** Identity of a quarantined value: its JSON (the reason and timestamp are not compared). */
function contentKey(entry: unknown): string {
  const data: unknown =
    typeof entry === 'object' && entry !== null && 'data' in entry ? entry.data : entry;
  try {
    // Quarantined data comes from parsed JSON, so it always serialises to a string.
    return JSON.stringify(data);
  } catch {
    return String(data);
  }
}

function quarantine(entries: readonly Omit<QuarantineEntry, 'at'>[]): void {
  const storage = getLocalStorage();
  if (!storage || entries.length === 0) return;
  let existing: unknown[] = [];
  try {
    const parsed: unknown = JSON.parse(storage.getItem(TEAMS_QUARANTINE_KEY) ?? '[]');
    if (Array.isArray(parsed)) existing = parsed;
  } catch {
    // A corrupt quarantine is replaced; it only ever holds data that was already unreadable.
  }
  // The same content is kept once, so data that keeps failing cannot fill the quarantine.
  const seen = new Set(existing.map((entry) => contentKey(entry)));
  const at = now();
  const fresh = entries.filter((entry) => {
    const key = contentKey(entry);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (fresh.length === 0) return;
  const next = [...existing, ...fresh.map((entry) => ({ at, ...entry }))].slice(
    -MAX_QUARANTINE_ENTRIES,
  );
  try {
    storage.setItem(TEAMS_QUARANTINE_KEY, JSON.stringify(next));
  } catch (error) {
    console.warn('[teams] Could not write the quarantine', error);
  }
}

/** Set by the storage adapter, consumed by `merge` during the same hydration. */
let corruptOnRead = false;
/** Set by `migrate` when the saved data comes from a newer build; consumed by `merge`. */
let newerVersionOnRead = false;
/**
 * True while storage holds data from a newer build: writes are refused so this (older) build
 * can't replace it with its own, smaller state. Re-evaluated on every hydration.
 */
let readOnly = false;
let warnedWriteFailure = false;

export const SAVE_FAILED_MESSAGE =
  "Couldn't save your changes in this browser — storage is full or blocked.";

const safeLocalStorage: StateStorage = {
  getItem: (name) => {
    const storage = getLocalStorage();
    let raw: string | null = null;
    try {
      raw = storage?.getItem(name) ?? null;
    } catch {
      return null;
    }
    if (raw === null) return null;
    try {
      JSON.parse(raw);
      return raw;
    } catch {
      quarantine([{ reason: 'saved teams were not valid JSON', data: raw }]);
      corruptOnRead = true;
      storage?.removeItem(name);
      return null;
    }
  },
  setItem: (name, value) => {
    if (readOnly) return;
    try {
      getLocalStorage()?.setItem(name, value);
    } catch (error) {
      // Quota or privacy mode: keep working in memory and say so once per session.
      if (warnedWriteFailure) return;
      warnedWriteFailure = true;
      console.warn('[teams] Could not save teams', error);
      toast.error(SAVE_FAILED_MESSAGE);
    }
  },
  removeItem: (name) => {
    try {
      getLocalStorage()?.removeItem(name);
    } catch {
      // Nothing to clean up if storage is unavailable.
    }
  },
};

/** Envelope state that could not be migrated is quarantined whole and replaced by `null`. */
const UNMIGRATABLE = Symbol('unmigratable');

/** Write a sanitised state back right away, in zustand persist's envelope. */
function persistNow(state: PersistedTeams): void {
  safeLocalStorage.setItem(TEAMS_STORAGE_KEY, JSON.stringify({ state, version: state.version }));
}

function rejectedToEntries(rejected: readonly RejectedTeam[]) {
  return rejected.map(({ key, reason, data }) => ({
    reason: key === null ? reason : `team "${key}": ${reason}`,
    data,
  }));
}

// ---------------------------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------------------------

export const useTeamsStore = create<TeamsState>()(
  persist(
    temporal(
      (set, get) => {
        /** Apply `recipe` to one team; skips the write (and the history entry) on a no-op. */
        const updateTeam = (teamId: string, recipe: (team: Team) => Team | null): boolean => {
          const team = getTeam(get().teams, teamId);
          if (!team) return false;
          const next = recipe(team);
          if (next === null || next === team) return false;
          set({ teams: { ...get().teams, [teamId]: { ...next, updatedAt: now() } } });
          return true;
        };

        const insertTeam = (team: Team, index: number) => {
          const order = get().order.filter((id) => id !== team.id);
          order.splice(Math.max(0, Math.min(index, order.length)), 0, team.id);
          set({ teams: { ...get().teams, [team.id]: team }, order });
        };

        return {
          ...emptyTeamsState(),
          recovery: null,

          createTeam: ({ name, game }) => {
            const team = buildTeam({
              id: newId(),
              name: normalizeTeamName(name),
              game,
              now: now(),
            });
            insertTeam(team, 0);
            return team.id;
          },

          renameTeam: (teamId, name) => {
            updateTeam(teamId, (team) => {
              const next = normalizeTeamName(name, team.name);
              return next === team.name ? null : { ...team, name: next };
            });
          },

          deleteTeam: (teamId) => {
            const { teams, order } = get();
            const team = getTeam(teams, teamId);
            if (!team) return null;
            const { [teamId]: _removed, ...rest } = teams;
            set({ teams: rest, order: order.filter((id) => id !== teamId) });
            return { team, index: Math.max(0, order.indexOf(teamId)) };
          },

          restoreTeam: ({ team, index }) => {
            if (Object.hasOwn(get().teams, team.id)) return;
            insertTeam(team, index);
          },

          duplicateTeam: (teamId) => {
            const source = getTeam(get().teams, teamId);
            if (!source) return null;
            const stamp = now();
            const copy: Team = {
              ...source,
              id: newId(),
              name: normalizeTeamName(`${source.name.slice(0, MAX_TEAM_NAME_LENGTH - 5)} copy`),
              members: withFreshUids(source.members),
              createdAt: stamp,
              updatedAt: stamp,
            };
            insertTeam(copy, get().order.indexOf(teamId) + 1);
            return copy.id;
          },

          setGame: (teamId, game) => {
            const slug = typeof game === 'string' ? game : game.slug;
            updateTeam(teamId, (team) => {
              if (team.game === slug) return null;
              const members =
                typeof game === 'string'
                  ? team.members
                  : team.members.map((member) => normalizeMemberForGame(member, { game }));
              return { ...team, game: slug, members };
            });
          },

          addMember: (teamId, member) =>
            updateTeam(teamId, (team) =>
              team.members.length >= MAX_TEAM_SIZE || team.members.some((m) => m.uid === member.uid)
                ? null
                : { ...team, members: [...team.members, cleanNickname(member)] },
            ),

          updateMember: (teamId, uid, patch) => {
            updateTeam(teamId, (team) => {
              const index = team.members.findIndex((m) => m.uid === uid);
              const current = team.members[index];
              if (!current) return null;
              const members = team.members.slice();
              members[index] = { ...current, ...cleanNickname(patch), uid };
              return { ...team, members };
            });
          },

          removeMember: (teamId, uid) => {
            const removed =
              getTeam(get().teams, teamId)?.members.find((m) => m.uid === uid) ?? null;
            if (!removed) return null;
            updateTeam(teamId, (team) => ({
              ...team,
              members: team.members.filter((m) => m.uid !== uid),
            }));
            return removed;
          },

          moveMember: (teamId, from, to) => {
            updateTeam(teamId, (team) => {
              const { length } = team.members;
              if (from === to || from < 0 || to < 0 || from >= length || to >= length) return null;
              const members = team.members.slice();
              const [moved] = members.splice(from, 1);
              if (!moved) return null;
              members.splice(to, 0, moved);
              return { ...team, members };
            });
          },

          replaceMembers: (teamId, members) => {
            updateTeam(teamId, (team) => ({
              ...team,
              members: members.slice(0, MAX_TEAM_SIZE).map(cleanNickname),
            }));
          },

          importTeam: (shared, game) => {
            const stamp = now();
            const members = withFreshUids(shared.members);
            const team: Team = {
              id: newId(),
              name: normalizeTeamName(shared.name, 'Imported team'),
              game: shared.game,
              members:
                game === undefined
                  ? members
                  : members.map((member) => normalizeMemberForGame(member, { game })),
              createdAt: stamp,
              updatedAt: stamp,
            };
            insertTeam(team, 0);
            return team.id;
          },

          dismissRecovery: () => {
            if (get().recovery !== null) set({ recovery: null });
          },
        };
      },
      {
        limit: HISTORY_LIMIT,
        partialize: ({ teams, order }): TrackedState => ({ teams, order }),
        // Only real changes to teams or order create an undo step (not `recovery`).
        equality: (past, current) => past.teams === current.teams && past.order === current.order,
      },
    ),
    {
      name: TEAMS_STORAGE_KEY,
      version: TEAMS_STORE_VERSION,
      storage: createJSONStorage(() => safeLocalStorage),
      partialize: ({ version, teams, order }): PersistedTeams => ({ version, teams, order }),
      migrate: (persisted, fromVersion) => {
        const result = migrateTeamsState(persisted, fromVersion);
        if (result.ok) return result.state;
        // A newer build's data stays where it is (read-only below); anything else is set aside.
        if (result.newerVersion) newerVersionOnRead = true;
        else quarantine([{ reason: result.reason, data: persisted }]);
        return UNMIGRATABLE;
      },
      merge: (persisted, current) => {
        // Decided before zustand writes the migrated state back (right after `merge`).
        readOnly = newerVersionOnRead;
        newerVersionOnRead = false;
        if (readOnly) {
          // Keep whatever this tab already shows; never replace the newer data.
          corruptOnRead = false;
          return { ...current, recovery: { quarantined: 0, corrupt: false, readOnly: true } };
        }
        const corrupt = corruptOnRead || persisted === UNMIGRATABLE;
        corruptOnRead = false;
        const { state, rejected } = sanitizeTeamsState(
          persisted === UNMIGRATABLE ? undefined : persisted,
        );
        quarantine(rejectedToEntries(rejected));
        // Save the cleaned state so the same teams are not quarantined again on every load.
        if (rejected.length > 0) persistNow(state);
        const recovery =
          corrupt || rejected.length > 0 ? { quarantined: rejected.length, corrupt } : null;
        return { ...current, ...state, recovery };
      },
    },
  ),
);

/** Resolves once the store has read localStorage (synchronous today, but not guaranteed). */
export function whenTeamsHydrated(): Promise<void> {
  const { persist: api } = useTeamsStore;
  if (api.hasHydrated()) return Promise.resolve();
  return new Promise((resolve) => {
    const unsubscribe = api.onFinishHydration(() => {
      unsubscribe();
      resolve();
    });
  });
}

/** Read one team after hydration (for route loaders). */
export async function loadTeam(teamId: string): Promise<Team | undefined> {
  await whenTeamsHydrated();
  return getTeam(useTeamsStore.getState().teams, teamId);
}

/**
 * Keep tabs in sync: when another tab saves teams, re-read them here. Undo history is cleared
 * because it would describe states this tab no longer has. Returns a cleanup function.
 */
export function syncTeamsAcrossTabs(): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== TEAMS_STORAGE_KEY) return;
    void Promise.resolve(useTeamsStore.persist.rehydrate()).then(() => {
      useTeamsStore.temporal.getState().clear();
    });
  };
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener('storage', onStorage);
  };
}

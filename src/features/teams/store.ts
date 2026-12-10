/**
 * The saved-teams store: the user's only durable data.
 *
 * - Persisted to localStorage under `sixfold:teams` with versioned migrations (`migrations.ts`).
 * - Every team is validated with `TeamSchema` on rehydrate. Invalid teams are moved to
 *   `sixfold:teams:quarantine` instead of being deleted, and unreadable JSON resets to an empty
 *   store; neither can crash the app. The UI reports both through `recovery`.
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
  TeamSchema,
  type SharedTeam,
  type Team,
  type TeamMember,
} from '@/domain';

import {
  emptyTeamsState,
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
  setGame: (teamId: string, game: string) => void;
  /** Append a member. Returns false when the team is full or the uid is taken. */
  addMember: (teamId: string, member: TeamMember) => boolean;
  updateMember: (teamId: string, uid: string, patch: MemberPatch) => void;
  /** Remove a member; returns it so the caller can offer undo. */
  removeMember: (teamId: string, uid: string) => TeamMember | null;
  moveMember: (teamId: string, from: number, to: number) => void;
  /** Replace all members (first six are kept). */
  replaceMembers: (teamId: string, members: readonly TeamMember[]) => void;
  /** Save a shared or imported team as a new team; returns its id. */
  importTeam: (shared: SharedTeam) => string;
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

/** Trim, collapse whitespace and clamp to the schema limit; `fallback` when nothing is left. */
export function normalizeTeamName(name: string, fallback = 'Untitled team'): string {
  const clean = name.replace(/\s+/g, ' ').trim().slice(0, MAX_TEAM_NAME_LENGTH).trim();
  return clean.length > 0 ? clean : fallback;
}

const withFreshUids = (members: readonly TeamMember[]): TeamMember[] =>
  members.slice(0, MAX_TEAM_SIZE).map((member) => ({ ...member, uid: newId() }));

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
  const at = now();
  const next = [...existing, ...entries.map((entry) => ({ at, ...entry }))].slice(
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
let warnedWriteFailure = false;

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
    try {
      getLocalStorage()?.setItem(name, value);
    } catch (error) {
      // Quota or privacy mode: keep working in memory and say so once.
      if (!warnedWriteFailure) console.warn('[teams] Could not save teams', error);
      warnedWriteFailure = true;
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
          const team = get().teams[teamId];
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
            const team = teams[teamId];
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
            const source = get().teams[teamId];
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
            updateTeam(teamId, (team) => (team.game === game ? null : { ...team, game }));
          },

          addMember: (teamId, member) =>
            updateTeam(teamId, (team) =>
              team.members.length >= MAX_TEAM_SIZE || team.members.some((m) => m.uid === member.uid)
                ? null
                : { ...team, members: [...team.members, member] },
            ),

          updateMember: (teamId, uid, patch) => {
            updateTeam(teamId, (team) => {
              const index = team.members.findIndex((m) => m.uid === uid);
              const current = team.members[index];
              if (!current) return null;
              const members = team.members.slice();
              members[index] = { ...current, ...patch, uid };
              return { ...team, members };
            });
          },

          removeMember: (teamId, uid) => {
            const removed = get().teams[teamId]?.members.find((m) => m.uid === uid) ?? null;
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
            updateTeam(teamId, (team) => ({ ...team, members: members.slice(0, MAX_TEAM_SIZE) }));
          },

          importTeam: (shared) => {
            const stamp = now();
            const team: Team = {
              id: newId(),
              name: normalizeTeamName(shared.name, 'Imported team'),
              game: shared.game,
              members: withFreshUids(shared.members),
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
        quarantine([{ reason: result.reason, data: persisted }]);
        return UNMIGRATABLE;
      },
      merge: (persisted, current) => {
        const corrupt = corruptOnRead || persisted === UNMIGRATABLE;
        corruptOnRead = false;
        const { state, rejected } = sanitizeTeamsState(
          persisted === UNMIGRATABLE ? undefined : persisted,
        );
        quarantine(rejectedToEntries(rejected));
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
  return useTeamsStore.getState().teams[teamId];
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

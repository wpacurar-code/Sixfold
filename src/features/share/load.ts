import type { QueryClient } from '@tanstack/react-query';

import { ensureGameData, ensureGames } from '@/data/hooks';
import { decodeShare, type SharedTeam, type ShareError } from '@/domain';

import { normalizePayload } from './url';

/** Outcome of opening a share link. Never an exception for bad links. */
export type SharedTeamLoad =
  | { readonly status: 'ok'; readonly team: SharedTeam }
  | { readonly status: 'empty' }
  | { readonly status: 'invalid'; readonly error: ShareError }
  | { readonly status: 'unknown-game'; readonly game: string };

/**
 * Decode a share payload and load the game data its card needs. Malformed or future-version
 * payloads and unknown games resolve to error states; only data-loading failures (network)
 * reject, for the route's error boundary.
 */
export async function loadSharedTeam(
  payload: string,
  queryClient: QueryClient,
): Promise<SharedTeamLoad> {
  const clean = normalizePayload(payload);
  if (clean === '') return { status: 'empty' };
  const decoded = decodeShare(clean);
  if (!decoded.ok) return { status: 'invalid', error: decoded.error };
  const team = decoded.value;
  const games = await ensureGames(queryClient);
  if (!games.some((game) => game.slug === team.game)) {
    return { status: 'unknown-game', game: team.game };
  }
  await ensureGameData(queryClient, team.game);
  return { status: 'ok', team };
}

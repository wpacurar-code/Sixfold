import { memo } from 'react';

import { DockPanel } from './dock-panel';
import { MobileDock } from './mobile-dock';
import { DESKTOP_QUERY, useMediaQuery } from './use-media-query';

/**
 * The current team's six slots. At ≥1024px a vertical panel that fills its container's height
 * (header with a live summary, sortable slots, footer); below that, a fixed bottom bar of
 * avatars that opens the same panel in a bottom sheet.
 *
 * Reads the team via `useCurrentTeam()` and opens the member editor by setting the `edit`
 * search param of `/teams/$teamId/build` to the member uid. Empty slots focus the element with
 * id `pokedex-search`. Memoised: filtering the Pokédex never re-renders the team.
 */
export const TeamDock = memo(function TeamDock() {
  const desktop = useMediaQuery(DESKTOP_QUERY, true);
  return desktop ? <DockPanel className="h-full" /> : <MobileDock />;
});

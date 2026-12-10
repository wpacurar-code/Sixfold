/**
 * Window events the palette dispatches for features it does not own. Each is a plain
 * `CustomEvent` with no `detail`; listeners subscribe with `window.addEventListener(name, …)`.
 */

/** Open the Showdown import flow for the current team (team routes only). */
export const IMPORT_SHOWDOWN_EVENT = 'sixfold:import-showdown';

/** Open the Showdown export flow for the current team (team routes only). */
export const EXPORT_SHOWDOWN_EVENT = 'sixfold:export-showdown';

/** Open the new-team dialog. Dispatched after navigating to `/`, so the home page can listen. */
export const NEW_TEAM_EVENT = 'sixfold:new-team';

export type PaletteEventName =
  typeof IMPORT_SHOWDOWN_EVENT | typeof EXPORT_SHOWDOWN_EVENT | typeof NEW_TEAM_EVENT;

export function dispatchPaletteEvent(name: PaletteEventName): void {
  window.dispatchEvent(new CustomEvent(name));
}

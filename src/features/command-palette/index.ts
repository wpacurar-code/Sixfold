/**
 * Ctrl+K command palette (Phase 2H). The root layout mounts `LazyCommandPalette`, a tiny host
 * that loads the palette on idle or on the first open request; `CommandPalette` is the palette.
 */
export { CommandPalette } from './command-palette';
export { LazyCommandPalette } from './lazy-command-palette';
export {
  EXPORT_SHOWDOWN_EVENT,
  IMPORT_SHOWDOWN_EVENT,
  NEW_TEAM_EVENT,
  type PaletteEventName,
} from './events';
export { RECENTS_STORAGE_KEY } from './recents';

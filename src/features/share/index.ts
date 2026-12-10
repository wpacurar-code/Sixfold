/**
 * Share links: build and read `/share?t=<payload>` URLs, copy helpers, and the Share dialog.
 *
 * - `shareUrlFor(team)` – absolute link for a team in the running app.
 * - `loadSharedTeam(payload, queryClient)` – the `/share` route loader: decode + load game data.
 * - `ShareDialog` – controlled dialog with the link and a copy button. To open it from anywhere
 *   (e.g. the command palette), call `openShareDialog(teamId)` from `@/features/import-export`.
 */
export { copyWithToast, writeClipboardText } from './clipboard';
export { loadSharedTeam, type SharedTeamLoad } from './load';
export { ShareDialog, type ShareDialogProps } from './share-dialog';
export {
  buildShareUrl,
  currentLocation,
  normalizeBase,
  normalizePayload,
  payloadFromUrl,
  SHARE_PARAM,
  SHARE_PATH,
  shareHint,
  shareUrlFor,
  type ShareLocation,
} from './url';

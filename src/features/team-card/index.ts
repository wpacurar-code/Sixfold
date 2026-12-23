/**
 * The team card: a 1200×630 artefact of the whole team in the app's theme, with PNG export.
 *
 * - `TeamCard` – props `{ team: SharedTeam; ctx: GameContext; shareHint?; interactive?; ref? }`.
 *   Renders at native size; wrap in `ScaledCard` to fit the viewport.
 * - `useCardExport(cardRef, name)` – `download()` / `copyImage()` of the card, with toasts.
 * - `CardPage` – the `/teams/$teamId/card` page; `SharedTeamPage` – the `/share` page.
 */
export { CardPage } from './card-page';
export {
  CARD_HEIGHT,
  CARD_WIDTH,
  canCopyImage,
  copyCardImage,
  downloadDataUrl,
  exportFilename,
  renderCardBlob,
  renderCardPng,
  slugify,
} from './export';
export { cardMember, cardSummary, type CardMember, type CardSummary } from './model';
export { ScaledCard } from './scaled-card';
export { SharedTeamPage, type SharedTeamPageProps } from './shared-team-page';
export { SharedTeamSkeleton, ShareLinkError, type ShareLinkErrorProps } from './shared-team-states';
export { TeamCard, type TeamCardProps } from './team-card';
export { useCardExport, type CardExport, type CardExportTask } from './use-card-export';

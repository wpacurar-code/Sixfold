/**
 * The team bar (name field, view switcher, game switcher, Share) only shows on team routes, so
 * it loads on demand. The team route's loader calls this to fetch it alongside the team's data
 * (including on hover/intent preloads), so it is usually ready before the page renders.
 */
export function loadTeamBar() {
  return import('./team-bar');
}

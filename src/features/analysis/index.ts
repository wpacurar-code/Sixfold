/**
 * Team analysis: weakness heatmap, coverage, stat profile, speed tiers, suggestions and
 * validation. `AnalysisPage` is the `/teams/$teamId/analysis` page; the panels are exported
 * for reuse.
 */
export { AnalysisPage } from './analysis-page';
export { CoverageGrid, type CoverageGridProps } from './coverage-grid';
export {
  describeMultiplier,
  formatMultiplier,
  multiplierTone,
  romanGeneration,
  TONE_CLASS,
  type MultiplierTone,
} from './format';
export {
  battlerOf,
  finalStats,
  memberName,
  reasonText,
  ROLE_LABELS,
  speedTiers,
  type SpeedTier,
} from './model';
export { SpeedTiers, StatProfile } from './stat-profile';
export { Suggestions } from './suggestions';
export { ValidationPanel } from './validation-panel';
export { WeaknessHeatmap, type WeaknessHeatmapProps } from './weakness-heatmap';

/** Structured, non-fatal data-quality notes collected during a run and printed by the report. */

export const WARNING_MESSAGES = {
  'learnset-borrowed': 'borrows the learnset of its default form',
  'learnset-missing': 'has no learnset (empty learnset emitted)',
  'stone-unresolved': 'has no resolvable Mega Stone / orb',
  'abilities-inherited': 'has no abilities upstream; inherited from its base form',
} as const;

export type WarningCode = keyof typeof WARNING_MESSAGES;

export interface EtlWarning {
  readonly code: WarningCode;
  /** Where it happened: a game slug, or `pokemon` for global data. */
  readonly scope: string;
  /** The Pokémon (or other record) concerned. */
  readonly subject: string;
}

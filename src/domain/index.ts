/**
 * Public API of the domain layer: pure, framework-free game logic.
 * Features import from `@/domain` only — never from individual modules.
 */
export * from './context';
export * from './types/effectiveness';
export * from './game/resolve';
export * from './stats/natures';
export * from './stats/calc';
export * from './pool/availability';
export * from './pool/learnable';
export * from './team/model';
export * from './team/factory';
export * from './team/validate';
export * from './team/battle-form';
export * from './analysis/matchups';
export * from './analysis/defense';
export * from './analysis/offense';
export * from './analysis/summary';
export * from './suggest/suggest';
export * from './showdown/showdown';
export * from './share/codec';
export * from './search/filter';
export * from './text/sanitize';

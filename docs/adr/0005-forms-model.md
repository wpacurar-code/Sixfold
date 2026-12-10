# 0005. Form model: team-eligible entries vs battle-only forms

- Status: Accepted
- Date: 2026-12-10

## Context

Pokémon have regional variants (Alolan Raichu), alternate forms (Rotom-Wash), battle-only
transformations (Mega Evolution, Primal Reversion, Gigantamax) and purely cosmetic variants
(Unown letters). Each behaves differently in team building.

## Decision

- Entries are keyed by PokeAPI `pokemon.id`, which also keys sprites and learnsets.
- Regional and alternate forms are separate, selectable entries.
- Battle-only forms are not selectable on their own; they hang off their base entry as
  `battleForms` with the item that enables them, and a member may opt into one (`battleFormId`)
  when the game supports the mechanic.
- Cosmetic variants are ignored.

## Consequences

- The grid stays meaningful (no 50 Vivillon patterns), while megas remain first-class on the card.
- Validation can enforce that a Mega needs its stone and the game must support megas.

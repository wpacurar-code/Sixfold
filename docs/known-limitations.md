# Known limitations

Gaps we know about and have chosen not to fix yet. Each entry gives the behaviour, why it is
this way, and how it could be fixed. Data-pipeline limitations (coarse item availability, Gen I
Special, Champions learnsets…) are listed in [data-pipeline.md](data-pipeline.md#known-limitations).

## Regional forms show their species' dex numbers

**Behaviour.** In Scarlet & Violet, Alolan Raichu shows Paldea #75 (and Kitakami #22), although
it is only obtainable through HOME. Kantonian Tauros shows Paldea #223 in the same way.

**Why.** PokeAPI numbers species, not forms (`pokemon_dex_numbers` has no form column). The
ETL's pool rules (`transform/pools.ts`) give every form in a game's pool its species' numbers,
so a form that is not native to the region still looks native.

**Possible fix.** Curate, per game, which forms the regional dex actually covers (Paldea: Paldean
Wooper and Tauros, not Alolan Raichu) as an ETL override, and give the other forms an empty
`dex` map so the UI treats them as transfer-only.

## Kantonian Farfetch'd, Mr. Mime, Corsola and Linoone count as not fully evolved in Gen 8+

**Behaviour.** From Sword & Shield on, `isFullyEvolved` (`src/domain/pool/availability.ts`)
reports these four as able to evolve, because Sirfetch'd, Mr. Rime, Cursola and Obstagoon exist.
Only their Galarian forms evolve; the Kantonian/Hoenn forms are fully evolved. Filters and
"fully evolved" hints are wrong for them.

**Why.** `evolvesTo` lists species, and is identical for every form of a species.

**Possible fix.** The data now carries the exact pre-evolution form of every Pokémon
(`evolvesFromPokemonId`, see [data-pipeline.md](data-pipeline.md#forms-transformformsts-transformpokemonts-overridesformsts-overridesevolutionsts)).
A form is not fully evolved when some Pokémon available in the game has
`evolvesFromPokemonId === form.id`; building that reverse index in the domain (or emitting an
`evolvesToPokemonIds` field from the ETL) fixes all four without new curation.

## Gen 2 berry names are not recognised by the Showdown importer

**Behaviour.** Gen 2 sets holding Mint Berry, Miracle Berry, PRZCureBerry, PSNCureBerry, Ice
Berry, Burnt Berry, Bitter Berry, MysteryBerry, Gold Berry or plain Berry import with an
"unknown item" warning and no item.

**Why.** The items file uses each item's current English name and identifier only (Chesto
Berry, Lum Berry…); PokeAPI has no rows for the Gen 2 names.

**Possible fix.** An alias table in the importer (or an ETL override emitting `aliases`):
Mint → Chesto, Miracle → Lum, PRZCure → Cheri, PSNCure → Pecha, Ice → Rawst, Burnt → Aspear,
Bitter → Persim, Mystery → Leppa, Berry → Oran, Gold → Sitrus (approximate: the Gen 2 Gold
Berry restores a fixed 30 HP). Export would also need the Gen 2 name in Gen 2 games.

## Move legality ignores transfer-only moves

**Behaviour.** A move is legal only if the Pokémon (or a pre-evolution) can learn it in the
team's game. Moves that can only arrive by transfer are flagged as `move-not-learnable`, e.g.
Gold & Silver Zapdos with Thunderbolt taught by a Red & Blue TM and traded forward, or event
moves.

**Why.** Shards hold one game's learnsets (see [ADR 0004](adr/0004-per-game-shards.md)), and
transfer compatibility differs by era (Gen 1 ↔ 2 time capsule, Pal Park, Poké Transporter,
HOME), so modelling it means loading other games' learnsets and encoding those rules.

**Possible fix.** Downgrade to a warning ("only by transfer from …") using a per-era transfer
graph: when the move is learnable in an earlier game connected to this one, look it up in that
game's shard (already lazily loadable) and report the source game instead of an error.

## Hidden Power's type is analysed but not yet shown in move lists

**Behaviour.** Coverage analysis and Showdown export use the type from the member's IVs
(`resolveMemberMove`, `hiddenPowerType`), but the editor's move slots and pickers still show
Hidden Power with its base Normal type.

**Why.** Those components resolve moves with `resolveMove`, which knows the game but not the
member.

**Possible fix.** Use `resolveMemberMove(move, member, ctx)` from `@/domain` in the member
editor, the team dock and the team card wherever a member's move is displayed.

## Gen 1/2 values are normalised only where a game object is passed

**Behaviour.** Switching a team to a Gen 1/2 game normalises its members (DVs clamped to 0–15,
shared Special DV, derived HP DV) only when `setGame` receives the `Game`, and saving a shared
team does so only when `importTeam` receives it. The current callers pass the slug, so values
stay as they were until edited. This is harmless: validation checks only the editable DVs, and
the stat formula and Showdown export read the effective DVs (`gen12Dvs`).

**Possible fix.** Pass the `Game` from the game switcher and the shared-team page (both have it).

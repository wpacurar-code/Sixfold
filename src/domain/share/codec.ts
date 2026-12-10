import LZString from 'lz-string';
import { z } from 'zod';

import { TYPE_SLUGS, type TeraType } from '@/data/schema';
import { NATURE_SLUGS, TeamSchema, type Team, type TeamMember } from '@/domain/team/model';

export type ShareError =
  | { readonly kind: 'unsupported-version'; readonly version: string }
  | { readonly kind: 'malformed'; readonly detail: string };

export type Result<T, E> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: E };

/** Shared payload: a team without local metadata (ids/timestamps are reassigned on import). */
export type SharedTeam = Pick<Team, 'name' | 'game' | 'members'>;

const VERSION = 'v1';
const TERA_TYPES: readonly TeraType[] = [...TYPE_SLUGS, 'stellar'];
const GENDERS = [null, 'M', 'F'] as const;

/**
 * Wire format (v1), a JSON tuple:
 * `[name, game, members]`, each member being
 * `[pokemonId, nickname|0, level, gender (0 none / 1 M / 2 F), shiny 0|1, abilityId|0, itemId|0,
 *   natureIndex|-1, evs, ivs, moves (0 = empty), teraIndex|-1, battleFormId|0]`.
 * Nature indexes follow `NATURE_SLUGS`; tera indexes follow `TYPE_SLUGS` then `stellar`.
 */
const int = z.int();
const optionalId = z.int().nonnegative();
const stats = z.tuple([int, int, int, int, int, int]);
const WireMemberSchema = z.tuple([
  z.int().positive(),
  z.union([z.string(), z.literal(0)]),
  int,
  z.union([z.literal(0), z.literal(1), z.literal(2)]),
  z.union([z.literal(0), z.literal(1)]),
  optionalId,
  optionalId,
  z
    .int()
    .min(-1)
    .max(NATURE_SLUGS.length - 1),
  stats,
  stats,
  z.tuple([optionalId, optionalId, optionalId, optionalId]),
  z
    .int()
    .min(-1)
    .max(TERA_TYPES.length - 1),
  optionalId,
]);
const WireTeamSchema = z.tuple([z.string(), z.string(), z.array(WireMemberSchema)]);
type WireMember = z.infer<typeof WireMemberSchema>;
type WireTeam = z.infer<typeof WireTeamSchema>;

const SharedTeamSchema = TeamSchema.pick({ name: true, game: true, members: true });

const orZero = (value: number | null) => value ?? 0;
const orNull = (value: number) => (value === 0 ? null : value);

function toWireMember(m: TeamMember): WireMember {
  return [
    m.pokemonId,
    m.nickname ?? 0,
    m.level,
    m.gender === 'M' ? 1 : m.gender === 'F' ? 2 : 0,
    m.shiny ? 1 : 0,
    orZero(m.abilityId),
    orZero(m.itemId),
    m.nature === null ? -1 : NATURE_SLUGS.indexOf(m.nature),
    [...m.evs],
    [...m.ivs],
    [orZero(m.moves[0]), orZero(m.moves[1]), orZero(m.moves[2]), orZero(m.moves[3])],
    m.teraType === null ? -1 : TERA_TYPES.indexOf(m.teraType),
    orZero(m.battleFormId),
  ];
}

function fromWireMember(w: WireMember, index: number): TeamMember {
  const [
    pokemonId,
    nickname,
    level,
    gender,
    shiny,
    ability,
    item,
    nature,
    evs,
    ivs,
    moves,
    tera,
    form,
  ] = w;
  return {
    uid: `m${index}`,
    pokemonId,
    nickname: nickname === 0 ? null : nickname,
    level,
    gender: GENDERS[gender],
    shiny: shiny === 1,
    abilityId: orNull(ability),
    itemId: orNull(item),
    nature: NATURE_SLUGS[nature] ?? null,
    evs: [...evs],
    ivs: [...ivs],
    moves: [orNull(moves[0]), orNull(moves[1]), orNull(moves[2]), orNull(moves[3])],
    teraType: TERA_TYPES[tera] ?? null,
    battleFormId: orNull(form),
  };
}

/** `v1.` + lz-string (URI-safe) of a compact tuple encoding. Deterministic. */
export function encodeShare(team: SharedTeam): string {
  const wire: WireTeam = [team.name, team.game, team.members.map(toWireMember)];
  return `${VERSION}.${LZString.compressToEncodedURIComponent(JSON.stringify(wire))}`;
}

const malformed = (detail: string): Result<SharedTeam, ShareError> => ({
  ok: false,
  error: { kind: 'malformed', detail },
});

function decompress(body: string): unknown {
  try {
    const json = LZString.decompressFromEncodedURIComponent(body);
    return json ? (JSON.parse(json) as unknown) : undefined;
  } catch {
    return undefined;
  }
}

/** Inverse of `encodeShare`; validates with Zod; never throws. Member uids are regenerated as `m0`…`m5`. */
export function decodeShare(payload: string): Result<SharedTeam, ShareError> {
  const match = /^(v\d+)\.(.*)$/s.exec(payload.trim());
  if (!match) return malformed('Missing version prefix.');
  const [, version = '', body = ''] = match;
  if (version !== VERSION) return { ok: false, error: { kind: 'unsupported-version', version } };
  const json = decompress(body);
  if (json === undefined) return malformed('Could not decompress the payload.');
  const wire = WireTeamSchema.safeParse(json);
  if (!wire.success) return malformed('Unexpected payload shape.');
  const [name, game, members] = wire.data;
  const team = SharedTeamSchema.safeParse({ name, game, members: members.map(fromWireMember) });
  if (!team.success) {
    const issue = team.error.issues[0];
    return malformed(
      issue ? `Invalid team: ${issue.path.join('.')} ${issue.message}` : 'Invalid team.',
    );
  }
  return { ok: true, value: team.data };
}

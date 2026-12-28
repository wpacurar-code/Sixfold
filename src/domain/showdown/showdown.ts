import {
  TYPE_SLUGS,
  type PokemonEntry,
  type StatTuple,
  type TeraType,
  type TypeSlug,
} from '@/data/schema';
import type { Dataset, GameContext } from '@/domain/context';
import { resolvePokemon } from '@/domain/game/resolve';
import { memoizeWeak } from '@/domain/internal/memo';
import {
  defaultEvs,
  defaultIvs,
  gen12Dvs,
  HIDDEN_POWER_SLUG,
  HIDDEN_POWER_TYPES,
  hasHiddenPower,
  hiddenPowerIvs,
  hiddenPowerType,
  STAT_LABEL_LIST,
  type StatSystem,
} from '@/domain/stats/calc';
import { NATURES } from '@/domain/stats/natures';
import { isBattleFormSupported } from '@/domain/team/battle-form';
import { normalizeMemberForGame } from '@/domain/team/factory';
import { sanitizeText, stripControlChars } from '@/domain/text/sanitize';
import {
  MAX_DV,
  MAX_IV,
  MAX_LEVEL,
  MAX_TEAM_SIZE,
  type NatureSlug,
  type TeamMember,
} from '@/domain/team/model';
import { typeName } from '@/domain/types/effectiveness';

/**
 * Pokémon Showdown's id normalisation: lowercase, strip everything but a–z and 0–9. Diacritics
 * are folded first, so "Flabébé" and "Pokémon" match their ASCII spellings.
 */
export function toID(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

export type ParsedMember = Omit<TeamMember, 'uid'>;

export interface ParseResult {
  /** Members without `uid`s — the caller assigns them. */
  readonly members: readonly ParsedMember[];
  /** Human-readable warnings for unrecognised species/moves/items (those lines are skipped). */
  readonly warnings: readonly string[];
}

// ---------------------------------------------------------------------------------------------
// Name indexes
// ---------------------------------------------------------------------------------------------

interface NameIndexes {
  readonly pokemon: ReadonlyMap<string, PokemonEntry>;
  readonly moves: ReadonlyMap<string, number>;
  readonly items: ReadonlyMap<string, number>;
  readonly abilities: ReadonlyMap<string, number>;
}

/** Builds an id → value map; earlier keys win, so callers list the most specific names first. */
function indexBy<T, V>(
  rows: readonly T[],
  keys: (row: T) => readonly string[],
  value: (row: T) => V,
) {
  const map = new Map<string, V>();
  for (const pass of [0, 1, 2, 3]) {
    for (const row of rows) {
      const key = keys(row)[pass];
      if (key !== undefined && key !== '' && !map.has(key)) map.set(key, value(row));
    }
  }
  return map;
}

const nameIndexes = memoizeWeak((data: Dataset): NameIndexes => {
  const named = (row: { name: string; slug: string }) => [toID(row.name), toID(row.slug)];
  return {
    // Showdown names first (they disambiguate forms), then display names, then species names
    // for default forms only, then slugs.
    pokemon: indexBy(
      [...data.pokemon.values()],
      (p) => [
        toID(p.showdownName),
        toID(p.displayName),
        p.isDefault ? toID(p.name) : '',
        toID(p.slug),
      ],
      (p) => p,
    ),
    moves: indexBy([...data.moves.values()], named, (m) => m.id),
    items: indexBy([...data.items.values()], named, (i) => i.id),
    abilities: indexBy([...data.abilities.values()], named, (a) => a.id),
  };
});

const NATURE_BY_ID: ReadonlyMap<string, NatureSlug> = new Map(
  NATURES.map((n) => [toID(n.name), n.slug]),
);
const TERA_BY_ID: ReadonlyMap<string, TeraType> = new Map(
  [...TYPE_SLUGS, 'stellar' as const].map((t) => [toID(t), t]),
);
const STAT_INDEX_BY_ID: ReadonlyMap<string, readonly number[]> = new Map([
  ['hp', [0]],
  ['atk', [1]],
  ['def', [2]],
  ['spa', [3]],
  ['satk', [3]],
  ['spatk', [3]],
  ['spd', [4]],
  ['sdef', [4]],
  ['spdef', [4]],
  ['spe', [5]],
  ['spc', [3, 4]],
]);

// ---------------------------------------------------------------------------------------------
// Parsing
// ---------------------------------------------------------------------------------------------

const MAX_NICKNAME = 24;
/**
 * Longest paste `parseShowdown` reads. Six fully specified sets (nickname, item, ability, level,
 * shiny, tera, EVs, IVs, nature, four moves) take about 2 KB, so 20 000 characters is ~10×
 * headroom while keeping every parse fast.
 */
export const MAX_PASTE_LENGTH = 20_000;
const IGNORED_KEYS: ReadonlySet<string> = new Set([
  'happiness',
  'pokeball',
  'dynamaxlevel',
  'gender',
]);

/** Keys of `Key: value` lines inside a set (anything else with a colon may be a header). */
const SET_KEYS: ReadonlySet<string> = new Set([
  'ability',
  'level',
  'shiny',
  'gigantamax',
  'teratype',
  'evs',
  'ivs',
  'hiddenpower',
  ...IGNORED_KEYS,
]);

type LineKind = 'move' | 'key' | 'nature' | 'other';

function lineKind(line: string): LineKind {
  if (line.startsWith('-') || line.startsWith('~')) return 'move';
  if (/^\S+\s+Nature$/i.test(line)) return 'nature';
  const colon = line.indexOf(':');
  return colon !== -1 && SET_KEYS.has(toID(line.slice(0, colon))) ? 'key' : 'other';
}

/**
 * Splits text into sets. Blank lines and `=== team ===` headers separate them; so does a line
 * that can only be a new set's header: any other line after move lines, or one that names an
 * item (` @ `) or a Pokémon. Pastes that lost their blank lines therefore still split.
 */
function splitSets(text: string, data: Dataset): string[][] {
  const sets: string[][] = [];
  let current: string[] = [];
  let previous: LineKind | null = null;
  const flush = () => {
    if (current.length > 0) sets.push(current);
    current = [];
    previous = null;
  };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (line === '' || line.startsWith('===')) {
      flush();
      continue;
    }
    const kind = lineKind(line);
    const startsSet =
      current.length > 0 &&
      kind === 'other' &&
      (previous === 'move' || line.includes(' @ ') || parseHeader(line, data).entry !== undefined);
    if (startsSet) flush();
    current.push(line);
    previous = kind;
  }
  flush();
  return sets;
}

interface Header {
  readonly nickname: string | null;
  readonly speciesText: string;
  readonly entry: PokemonEntry | undefined;
  readonly gender: 'M' | 'F' | null;
  readonly itemText: string | null;
}

/** `Nickname (Species) (M) @ Item`, following Showdown's disambiguation rules. */
function parseHeader(line: string, data: Dataset): Header {
  // A nickname may contain ` @ ` too; a line ending in `(Species)` or `(M)` holds no item.
  const at = line.endsWith(')') ? -1 : line.lastIndexOf(' @ ');
  const itemText = at === -1 ? null : line.slice(at + 3).trim() || null;
  let head = (at === -1 ? line : line.slice(0, at)).trim();
  const genderMatch = /\s\((M|F)\)$/.exec(head);
  const gender = genderMatch?.[1] === 'M' ? 'M' : genderMatch?.[1] === 'F' ? 'F' : null;
  if (genderMatch) head = head.slice(0, genderMatch.index).trim();

  const lookup = (name: string) => nameIndexes(data).pokemon.get(toID(name));
  const paren = head.lastIndexOf(' (');
  if (head.endsWith(')') && paren > 0) {
    const inner = head.slice(paren + 2, -1).trim();
    const outer = head.slice(0, paren).trim();
    return { nickname: outer, speciesText: inner, entry: lookup(inner), gender, itemText };
  }
  return { nickname: null, speciesText: head, entry: lookup(head), gender, itemText };
}

/** `252 Atk / 4 SpD / 252 Spe` → values by stat index; invalid parts are reported. */
function parseSpread(
  text: string,
  base: StatTuple,
  convert: (value: number) => number,
  warn: (part: string) => void,
): StatTuple {
  const spread: StatTuple = [...base];
  for (const part of text.split('/')) {
    const match = /^\s*(\d+)\s+([A-Za-z]+)\s*$/.exec(part);
    const indexes = match?.[2] === undefined ? undefined : STAT_INDEX_BY_ID.get(toID(match[2]));
    if (!match || !indexes) {
      warn(part.trim());
      continue;
    }
    for (const i of indexes) spread[i] = convert(Number(match[1]));
  }
  return spread;
}

interface SetParse {
  readonly member: ParsedMember | null;
  readonly warnings: string[];
}

const HIDDEN_POWER_ID = toID(HIDDEN_POWER_SLUG);
const HIDDEN_POWER_BY_ID: ReadonlyMap<string, TypeSlug> = new Map(
  HIDDEN_POWER_TYPES.map((type) => [toID(type), type]),
);

/**
 * `Hidden Power [Ice]` (or `Hidden Power: Ice`): without explicit IVs, use Showdown's canonical
 * spread for the type; with IVs, keep them and warn when they give another type. Games without
 * Hidden Power (Gen 8+, Let's Go, Legends) keep the plain move and untouched IVs.
 */
function applyHiddenPowerType(
  member: ParsedMember,
  text: string,
  ivsGiven: boolean,
  ctx: GameContext,
  warn: (message: string) => void,
): void {
  if (!hasHiddenPower(ctx.game)) return;
  const type = HIDDEN_POWER_BY_ID.get(toID(text));
  if (!type) {
    warn(`unknown Hidden Power type "${text}".`);
    return;
  }
  const system = ctx.game.features.statSystem;
  if (!ivsGiven) {
    member.ivs = hiddenPowerIvs(type, system) ?? member.ivs;
    return;
  }
  const actual = hiddenPowerType(normalizeMemberForGame(member, ctx).ivs, system);
  if (actual !== type) {
    const name = (slug: TypeSlug) => typeName(ctx.data.typeChart, slug);
    warn(`its IVs give Hidden Power ${name(actual)}, not ${name(type)}.`);
  }
}

function parseSet(lines: readonly string[], ctx: GameContext): SetParse {
  const { data, game } = ctx;
  const system = game.features.statSystem;
  const indexes = nameIndexes(data);
  const warnings: string[] = [];
  const [first = '', ...rest] = lines;
  const header = parseHeader(first, data);
  if (!header.entry) {
    return { member: null, warnings: [`Unknown Pokémon "${header.speciesText}" — set skipped.`] };
  }
  const baseId = header.entry.battleOnly ? header.entry.baseFormId : null;
  const base = (baseId === null ? undefined : data.pokemon.get(baseId)) ?? header.entry;
  const label = base.displayName;
  const warn = (message: string) => warnings.push(`${label}: ${message}`);

  let nickname = header.nickname === null ? null : sanitizeText(header.nickname) || null;
  if (nickname !== null && nickname.length > MAX_NICKNAME) {
    nickname = nickname.slice(0, MAX_NICKNAME);
    warn(`nickname shortened to ${MAX_NICKNAME} characters.`);
  }

  let itemId: number | null = null;
  if (header.itemText !== null) {
    itemId = indexes.items.get(toID(header.itemText)) ?? null;
    if (itemId === null) warn(`unknown item "${header.itemText}".`);
  }

  const member: ParsedMember = {
    pokemonId: base.id,
    nickname,
    level: MAX_LEVEL,
    gender: header.gender,
    shiny: false,
    abilityId: null,
    itemId,
    nature: null,
    evs: defaultEvs(system),
    ivs: defaultIvs(system),
    moves: [null, null, null, null],
    teraType: null,
    battleFormId: header.entry === base ? null : header.entry.id,
  };
  const moves: number[] = [];
  let hiddenPowerText: string | null = null;
  let hasHiddenPowerMove = false;
  let ivsGiven = false;

  for (const line of rest) {
    if (line.startsWith('-') || line.startsWith('~')) {
      // Negated classes keep these linear on unbalanced input (`- [[[[…`).
      const bracket = /\[([^\]]*)\]/.exec(line)?.[1]?.trim();
      const name = line
        .slice(1)
        .replace(/\[[^\]]*\]/g, '')
        .trim();
      const id = toID(name);
      const isHiddenPower = id.startsWith(HIDDEN_POWER_ID);
      const moveId =
        indexes.moves.get(id) ?? (isHiddenPower ? indexes.moves.get(HIDDEN_POWER_ID) : undefined);
      if (moveId === undefined) warn(`unknown move "${name}".`);
      else if (moves.length >= 4) warn(`more than four moves; "${name}" ignored.`);
      else {
        moves.push(moveId);
        if (isHiddenPower) {
          hasHiddenPowerMove = true;
          // `Hidden Power [Ice]`, or the older `Hidden Power Ice`.
          const typeText = bracket ?? id.slice(HIDDEN_POWER_ID.length);
          if (typeText !== '') hiddenPowerText = typeText;
        }
      }
      continue;
    }
    const natureMatch = /^(\S+)\s+Nature$/i.exec(line);
    if (natureMatch?.[1] !== undefined) {
      const nature = NATURE_BY_ID.get(toID(natureMatch[1]));
      if (nature) member.nature = nature;
      else warn(`unknown nature "${natureMatch[1]}".`);
      continue;
    }
    const colon = line.indexOf(':');
    const key = colon === -1 ? '' : toID(line.slice(0, colon));
    const value = colon === -1 ? '' : line.slice(colon + 1).trim();
    switch (key) {
      case 'ability': {
        // Its own abilities first: both Calyrex riders have an "As One" of their own.
        const { primary, secondary, hidden } = resolvePokemon(base, game).abilities;
        const id = toID(value);
        const abilityId =
          [primary, secondary, hidden].find(
            (own) => own !== null && toID(data.abilities.get(own)?.name ?? '') === id,
          ) ?? indexes.abilities.get(id);
        if (abilityId !== undefined) member.abilityId = abilityId;
        else if (id !== 'noability') warn(`unknown ability "${value}".`);
        break;
      }
      case 'level': {
        const level = Number(value);
        if (Number.isInteger(level) && level >= 1 && level <= MAX_LEVEL) member.level = level;
        else warn(`invalid level "${value}".`);
        break;
      }
      case 'shiny':
        member.shiny = toID(value) === 'yes';
        break;
      case 'gigantamax': {
        if (toID(value) !== 'yes') break;
        const gmax = base.battleForms.find((f) => f.kind === 'gmax');
        if (gmax) member.battleFormId = gmax.pokemonId;
        else warn('has no Gigantamax form.');
        break;
      }
      case 'teratype': {
        const tera = TERA_BY_ID.get(toID(value));
        if (tera) member.teraType = tera;
        else warn(`unknown Tera type "${value}".`);
        break;
      }
      case 'evs':
        member.evs = parseSpread(
          value,
          [0, 0, 0, 0, 0, 0],
          (v) => v,
          (part) => warn(`invalid EVs "${part}".`),
        );
        break;
      case 'hiddenpower':
        hiddenPowerText = value;
        break;
      case 'ivs':
        ivsGiven = true;
        member.ivs = parseSpread(
          value,
          defaultIvs(system),
          (v) => (system === 'gen12' ? Math.min(MAX_DV, Math.floor(v / 2)) : v),
          (part) => warn(`invalid IVs "${part}".`),
        );
        break;
      default:
        if (!IGNORED_KEYS.has(key)) warn(`ignored line "${line}".`);
    }
  }

  member.moves = [moves[0] ?? null, moves[1] ?? null, moves[2] ?? null, moves[3] ?? null];
  if (hasHiddenPowerMove && hiddenPowerText !== null) {
    applyHiddenPowerType(member, hiddenPowerText, ivsGiven, ctx, warn);
  }
  if (member.battleFormId === null && itemId !== null) {
    // Holding a Mega Stone / Primal Orb means the Pokémon transforms in battle. Match on the base
    // entry's own battle forms: one stone can serve several forms (e.g. Meowsticite).
    const form = base.battleForms.find((f) => f.itemId === itemId);
    if (form && isBattleFormSupported(form, game)) member.battleFormId = form.pokemonId;
  }
  // Gen 1/2: clamp to DVs, share the Special DV and derive the HP DV (read-only in the editor).
  return { member: normalizeMemberForGame(member, ctx), warnings };
}

/**
 * Parses Showdown "export" text (up to 6 sets). Never throws on user input. Unknown species skip
 * their set; unknown moves/items/abilities leave the field empty; all of these produce warnings.
 * Legality (pool, learnsets, EV limits) is left to `validateMember`.
 */
export function parseShowdown(text: string, ctx: GameContext): ParseResult {
  const members: ParsedMember[] = [];
  const warnings: string[] = [];
  let input = text;
  if (input.length > MAX_PASTE_LENGTH) {
    // Cut at the last line break inside the limit so no half line is parsed.
    const cut = input.lastIndexOf('\n', MAX_PASTE_LENGTH);
    input = input.slice(0, cut > 0 ? cut : MAX_PASTE_LENGTH);
    warnings.push(
      `Text longer than ${MAX_PASTE_LENGTH.toLocaleString('en-US')} characters; the rest was ignored.`,
    );
  }
  for (const lines of splitSets(input, ctx.data)) {
    const result = parseSet(lines, ctx);
    warnings.push(...result.warnings);
    if (!result.member) continue;
    if (members.length === MAX_TEAM_SIZE) {
      warnings.push(`Only the first ${MAX_TEAM_SIZE} Pokémon were imported.`);
      break;
    }
    members.push(result.member);
  }
  return { members, warnings };
}

// ---------------------------------------------------------------------------------------------
// Serialisation
// ---------------------------------------------------------------------------------------------

const formatSpread = (values: readonly number[], include: (value: number) => boolean) =>
  values
    .flatMap((value, i) => (include(value) ? [`${value} ${STAT_LABEL_LIST[i] ?? ''}`] : []))
    .join(' / ');

function evLine(evs: StatTuple, system: StatSystem): string | null {
  const defaults = defaultEvs(system);
  if (evs.every((ev, i) => ev === defaults[i])) return null;
  const listed = formatSpread(evs, (ev) => ev !== 0);
  return `EVs: ${listed === '' ? '0 HP' : listed}`;
}

function ivLine(ivs: StatTuple, system: StatSystem): string | null {
  const gen12 = system === 'gen12';
  const fullValue = gen12 ? MAX_DV : MAX_IV;
  // Showdown writes Gen 1/2 DVs on the IV scale (DV × 2); the HP and Sp. Def DVs are derived.
  const shown = (gen12 ? gen12Dvs(ivs) : ivs).map((iv) =>
    iv === fullValue ? null : gen12 ? iv * 2 : iv,
  );
  if (shown.every((v) => v === null)) return null;
  return `IVs: ${shown
    .flatMap((v, i) => (v === null ? [] : [`${v} ${STAT_LABEL_LIST[i] ?? ''}`]))
    .join(' / ')}`;
}

interface SerializeOptions {
  readonly system: StatSystem;
  /** Write `Hidden Power [Type]` (false in games without Hidden Power). */
  readonly hiddenPowerTypes: boolean;
}

function serializeMember(
  member: TeamMember,
  data: Dataset,
  { system, hiddenPowerTypes }: SerializeOptions,
): string | null {
  const entry = data.pokemon.get(member.pokemonId);
  if (!entry) return null;
  const species = entry.showdownName;
  // Defensive: a control character in a stored nickname must never start a new export line.
  const nickname = member.nickname === null ? '' : stripControlChars(member.nickname);
  const name = nickname !== '' && nickname !== species ? `${nickname} (${species})` : species;
  const gender = member.gender === null ? '' : ` (${member.gender})`;
  const itemName = member.itemId === null ? undefined : data.items.get(member.itemId)?.name;
  const abilityName =
    member.abilityId === null ? undefined : data.abilities.get(member.abilityId)?.name;
  const gmax = entry.battleForms.some(
    (f) => f.kind === 'gmax' && f.pokemonId === member.battleFormId,
  );
  const nature = NATURES.find((n) => n.slug === member.nature);
  const moveNames = member.moves.flatMap((id) => {
    const move = id === null ? undefined : data.moves.get(id);
    if (!move) return [];
    if (move.slug !== HIDDEN_POWER_SLUG || !hiddenPowerTypes) return [`- ${move.name}`];
    const type = typeName(data.typeChart, hiddenPowerType(member.ivs, system));
    return [`- ${move.name} [${type}]`];
  });
  const lines = [
    `${name}${gender}${itemName === undefined ? '' : ` @ ${itemName}`}`,
    abilityName === undefined ? null : `Ability: ${abilityName}`,
    member.level === MAX_LEVEL ? null : `Level: ${member.level}`,
    member.shiny ? 'Shiny: Yes' : null,
    gmax ? 'Gigantamax: Yes' : null,
    member.teraType === null ? null : `Tera Type: ${typeName(data.typeChart, member.teraType)}`,
    evLine(member.evs, system),
    nature ? `${nature.name} Nature` : null,
    ivLine(member.ivs, system),
    ...moveNames,
  ];
  return lines.filter((line) => line !== null).join('\n');
}

/**
 * Serialises members in canonical Showdown export format, omitting defaults (Level 100, IVs 31
 * / DVs 15, EVs 0 / 252 in Gen 1/2, non-shiny, no nature/tera/gender). Mega forms are implied by
 * the held stone; Gigantamax is written as `Gigantamax: Yes`; Hidden Power carries its type
 * (`Hidden Power [Ice]`) from the IVs. Pass the game context to use its stat system (default:
 * modern) and to drop the Hidden Power type in games without it. Unknown pokemon are skipped.
 */
export function serializeShowdown(
  members: readonly TeamMember[],
  data: Dataset,
  ctx?: GameContext,
): string {
  const options: SerializeOptions = {
    system: ctx?.game.features.statSystem ?? 'modern',
    hiddenPowerTypes: ctx === undefined || hasHiddenPower(ctx.game),
  };
  const sets = members.flatMap((m) => serializeMember(m, data, options) ?? []);
  return sets.length === 0 ? '' : `${sets.join('\n\n')}\n`;
}

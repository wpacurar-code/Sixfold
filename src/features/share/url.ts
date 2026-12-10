/**
 * Share links: `<origin><base>share?t=<payload>`, where the payload is `encodeShare(team)`.
 *
 * The payload alphabet (lz-string's URI-safe set) includes `+` and `$`, so it is always written
 * percent-encoded via `URLSearchParams`. A `+` that arrives unencoded (a hand-edited link, a chat
 * client that decodes) is read back by `URLSearchParams` as a space, which `normalizePayload`
 * reverses: spaces never occur in a valid payload.
 */
import { encodeShare, type SharedTeam } from '@/domain';

/** Path of the share route below the app base. */
export const SHARE_PATH = 'share';
/** Search parameter holding the payload. */
export const SHARE_PARAM = 't';

export interface ShareLocation {
  /** e.g. `https://sixfold.example`. */
  readonly origin: string;
  /** The app's base path (Vite `BASE_URL`), e.g. `/` or `/sixfold/`. */
  readonly base?: string;
}

/** `''` → `/`, `app` → `/app/`, `/app` → `/app/`. */
export function normalizeBase(base = '/'): string {
  const trimmed = base.trim().replace(/^\/+|\/+$/g, '');
  return trimmed === '' ? '/' : `/${trimmed}/`;
}

/** Absolute share URL for a team. */
export function buildShareUrl(team: SharedTeam, location: ShareLocation): string {
  const url = new URL(`${normalizeBase(location.base)}${SHARE_PATH}`, location.origin);
  url.searchParams.set(SHARE_PARAM, encodeShare(team));
  return url.toString();
}

/** Undo `+` → space damage (see the module comment) and surrounding whitespace. */
export function normalizePayload(raw: string): string {
  return raw.trim().replace(/ /g, '+');
}

/**
 * The payload of a share URL (absolute or relative), or `null` when the URL has none. Accepts
 * a bare payload (`v1.…`) too, so a pasted payload works like a pasted link.
 */
export function payloadFromUrl(input: string): string | null {
  const text = input.trim();
  if (/^v\d+\./.test(text)) return normalizePayload(text);
  try {
    const url = new URL(text, 'http://localhost');
    const value = url.searchParams.get(SHARE_PARAM);
    return value === null || value.trim() === '' ? null : normalizePayload(value);
  } catch {
    return null;
  }
}

/** Short, human hint for printed artefacts: `sixfold.example/share`. */
export function shareHint(location: ShareLocation): string {
  const { host } = new URL(location.origin);
  return `${host}${normalizeBase(location.base)}${SHARE_PATH}`;
}

/** The running app's location (browser only). */
export function currentLocation(): ShareLocation {
  return { origin: window.location.origin, base: import.meta.env.BASE_URL };
}

/** Absolute share URL for a team in the running app. */
export function shareUrlFor(team: SharedTeam): string {
  return buildShareUrl(team, currentLocation());
}

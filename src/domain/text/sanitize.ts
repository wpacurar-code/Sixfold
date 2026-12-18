/**
 * Helpers for user-supplied text (nicknames, team names, share payloads, echoed error details).
 */

/**
 * C0 controls (newlines and tabs included), DEL, and the bidi embedding/override/isolate
 * characters. Kept out of names so they can't inject lines into the Showdown export or reorder
 * the text around them on screen.
 */
// eslint-disable-next-line no-control-regex -- matching control characters is the point.
const UNSAFE_CHARS = /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g;

/** Removes control and bidi-override characters; leaves whitespace and everything else as is. */
export function stripControlChars(text: string): string {
  return text.replace(UNSAFE_CHARS, '');
}

/** `stripControlChars`, then trim. For values that are final (imports, decoded links, export). */
export function sanitizeText(text: string): string {
  return stripControlChars(text).trim();
}

/** Shortens `text` to at most `max` characters, ending in `…` when it was cut. */
export function truncateText(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, Math.max(0, max - 1))}…`;
}

/**
 * Property names every plain object inherits (`__proto__`, `constructor`, `toString`…) plus
 * `prototype`. Never valid as an id used to key a record.
 */
export const RESERVED_KEYS: ReadonlySet<string> = new Set([
  ...Object.getOwnPropertyNames(Object.prototype),
  'prototype',
]);

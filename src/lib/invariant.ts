/** Throws when `condition` is falsy. Use for programmer errors, never for user input. */
export function invariant(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`Invariant failed: ${message}`);
}

/** Marks code paths that are intentionally unimplemented in a contract stub. */
export function notImplemented(name: string): never {
  throw new Error(`Not implemented: ${name}`);
}

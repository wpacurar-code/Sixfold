/** Small, dependency-free collection helpers shared by the transforms. */

export function groupBy<T, K>(items: Iterable<T>, key: (item: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const item of items) {
    const k = key(item);
    const group = groups.get(k);
    if (group) group.push(item);
    else groups.set(k, [item]);
  }
  return groups;
}

/** Indexes items by key; on duplicate keys the first item wins. */
export function indexBy<T, K>(items: Iterable<T>, key: (item: T) => K): Map<K, T> {
  const index = new Map<K, T>();
  for (const item of items) {
    const k = key(item);
    if (!index.has(k)) index.set(k, item);
  }
  return index;
}

export const byNumber = (a: number, b: number): number => a - b;

/** Lexicographic comparison of numeric tuples (shorter tuple first on a tie). */
export function compareTuples(a: readonly number[], b: readonly number[]): number {
  const length = Math.min(a.length, b.length);
  for (let i = 0; i < length; i++) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return a.length - b.length;
}

export function uniqueSorted(values: Iterable<number>): number[] {
  return [...new Set(values)].sort(byNumber);
}

/** Returns the value for `key`, throwing a descriptive error when it is missing. */
export function must<K, V>(map: ReadonlyMap<K, V>, key: K, what: string): V {
  const value = map.get(key);
  if (value === undefined) throw new Error(`Missing ${what}: ${String(key)}`);
  return value;
}

/** Builds an object from entries whose keys are already in the desired order. */
export function recordFrom<V>(entries: Iterable<readonly [string, V]>): Record<string, V> {
  const record: Record<string, V> = {};
  for (const [key, value] of entries) record[key] = value;
  return record;
}

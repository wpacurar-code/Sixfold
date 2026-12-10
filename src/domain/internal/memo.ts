/**
 * Caches a derived value per object identity. Datasets, shards and game contexts are immutable
 * once built, so indexes derived from them can be computed once and garbage-collected with them.
 */
export function memoizeWeak<K extends object, V>(compute: (key: K) => V): (key: K) => V {
  const cache = new WeakMap<K, V>();
  return (key) => {
    if (cache.has(key)) return cache.get(key) as V;
    const value = compute(key);
    cache.set(key, value);
    return value;
  };
}

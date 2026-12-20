/**
 * Sets an entry as the most recently used of a map and forgets the least
 * recently used ones beyond `max`: a `Map` iterates in insertion order.
 *
 * @param map - The map, changed in place.
 * @param entry - The key and the value to set.
 * @param max - The most entries the map keeps.
 */
export function rememberBounded<TKey, TValue>(
  map: Map<TKey, TValue>,
  entry: readonly [TKey, TValue],
  max: number,
): void {
  map.delete(entry[0]);
  map.set(entry[0], entry[1]);
  for (const key of map.keys()) {
    if (map.size <= max) return;
    map.delete(key);
  }
}

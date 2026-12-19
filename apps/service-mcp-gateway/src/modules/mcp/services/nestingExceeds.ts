/**
 * Whether a parsed JSON value nests objects and arrays deeper than `limit`,
 * found without recursion. `JSON.stringify` recurses and fails on a value
 * nested deep enough, which `JSON.parse` accepted: such an answer must be
 * refused before its call is recorded as succeeded, not when it is written
 * to the client.
 *
 * @param value - The parsed JSON value.
 * @param limit - The number of nested levels of objects and arrays allowed; the value itself is at depth 0.
 * @returns Whether an object or array sits at depth `limit` or deeper.
 */
export function nestingExceeds(value: unknown, limit: number): boolean {
  const pending: [unknown, number][] = [[value, 0]];
  for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
    const [current, depth] = next;
    if (typeof current !== "object" || current === null) continue;
    if (depth >= limit) return true;
    for (const child of Object.values(current)) pending.push([child, depth + 1]);
  }
  return false;
}

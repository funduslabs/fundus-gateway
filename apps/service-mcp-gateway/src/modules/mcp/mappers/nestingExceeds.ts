/**
 * Whether a parsed JSON value nests objects and arrays deeper than `limit`,
 * found without recursion. `JSON.stringify` recurses and fails on a value
 * nested deep enough, which `JSON.parse` accepted: such an answer must be
 * refused before its call is recorded as succeeded, not when it is written
 * to the client.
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

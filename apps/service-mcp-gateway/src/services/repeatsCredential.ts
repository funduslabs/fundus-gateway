/**
 * Whether a value an upstream server sent repeats one of `echoes` in a
 * string or a key, compared as decoded text (so JSON escapes and the
 * punctuation around keys neither hide nor fake a match). Walked without
 * recursion, so no depth overflows the stack.
 *
 * @param value - The decoded value the upstream server sent.
 * @param echoes - The secrets of the credential headers (`echoesOf`).
 * @returns `true` when a string or key contains one of them; `false` without echoes.
 */
export function repeatsCredential(value: unknown, echoes: readonly string[]): boolean {
  if (echoes.length === 0) return false;
  const holdsEcho = (text: string): boolean => echoes.some((echo) => text.includes(echo));
  const pending: unknown[] = [value];
  for (let next = pending.pop(); pending.length > 0 || next !== undefined; next = pending.pop()) {
    if (typeof next === "string" && holdsEcho(next)) return true;
    if (typeof next !== "object" || next === null) continue;
    const entries = Object.entries(next);
    if (entries.some(([key]) => holdsEcho(key))) return true;
    for (const [, member] of entries) pending.push(member);
  }
  return false;
}

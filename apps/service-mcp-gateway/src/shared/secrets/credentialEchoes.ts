/** A header value with an authorization scheme: `<scheme> <credentials>`, as `Bearer`, `Basic` or `Token`. */
const SCHEMED_VALUE = /^[A-Za-z][A-Za-z0-9!#$%&'*+.^_`|~-]* +(\S.*)$/u;

/**
 * The secrets credential headers carry, as they could come back in an
 * upstream answer: each header value and, for one with an authorization
 * scheme (in any case), its credentials without the scheme.
 */
export function echoesOf(headers: Readonly<Record<string, string>>): string[] {
  const secrets = Object.values(headers).flatMap((value) => {
    const credentials = SCHEMED_VALUE.exec(value)?.[1];
    return credentials === undefined ? [value] : [value, credentials];
  });
  return [...new Set(secrets.filter((secret) => secret !== ""))];
}

/**
 * Whether a value an upstream server sent repeats one of `echoes` in a
 * string or a key, compared as decoded text (so JSON escapes and the
 * punctuation around keys neither hide nor fake a match). Walked without
 * recursion, so no depth overflows the stack.
 */
export function repeatsCredential(value: unknown, echoes: readonly string[]): boolean {
  if (echoes.length === 0) return false;
  const holdsEcho = (text: string): boolean => echoes.some((echo) => text.includes(echo));
  const pending: unknown[] = [value];
  for (let next = pending.pop(); pending.length > 0 || next !== undefined; next = pending.pop()) {
    if (typeof next === "string") {
      if (holdsEcho(next)) return true;
    } else if (typeof next === "object" && next !== null) {
      for (const [key, member] of Object.entries(next)) {
        if (holdsEcho(key)) return true;
        pending.push(member);
      }
    }
  }
  return false;
}

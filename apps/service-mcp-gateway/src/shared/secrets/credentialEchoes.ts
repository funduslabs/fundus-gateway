/**
 * The secrets a request's credential headers carry, as they could come back
 * in an answer: each header value, the token of a `Bearer` value, and each
 * as it is written inside a JSON string.
 */
export function echoesOf(headers: Readonly<Record<string, string>>): string[] {
  const secrets = Object.values(headers).flatMap((value) =>
    value.startsWith("Bearer ") ? [value, value.slice("Bearer ".length)] : [value],
  );
  return [...new Set(secrets.flatMap((secret) => [secret, JSON.stringify(secret).slice(1, -1)]))];
}

/** Whether a value an upstream server sent repeats one of `echoes`. */
export function repeatsCredential(value: unknown, echoes: readonly string[]): boolean {
  if (echoes.length === 0) return false;
  const text = JSON.stringify(value) ?? "";
  return echoes.some((echo) => echo !== "" && text.includes(echo));
}

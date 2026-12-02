/**
 * The tenant origin the platform proxy forwarded a request from
 * (`X-Forwarded-Proto`, `X-Forwarded-Host`, which it always sets), as a
 * serialised origin; `undefined` without them or when they make no origin.
 */
export function tenantOriginOf(headers: Headers): string | undefined {
  const proto = headers.get("x-forwarded-proto");
  const host = headers.get("x-forwarded-host");
  if (proto === null || host === null) return undefined;
  const value = `${proto}://${host}`;
  if (!URL.canParse(value)) return undefined;
  const { origin } = new URL(value);
  return origin === "null" ? undefined : origin;
}

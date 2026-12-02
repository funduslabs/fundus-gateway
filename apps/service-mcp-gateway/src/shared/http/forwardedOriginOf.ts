/**
 * The tenant origin the platform proxy forwarded a request from
 * (`X-Forwarded-Proto` and `X-Forwarded-Host`, which it always sets and
 * never takes from the client), or `undefined` without them or when they
 * do not form an origin. The product JWT does not name the host, so this
 * is where the gateway learns the URL its clients use.
 */
export function forwardedOriginOf(headers: Headers): string | undefined {
  const proto = headers.get("x-forwarded-proto");
  const host = headers.get("x-forwarded-host");
  if (proto === null || host === null) return undefined;
  const value = `${proto}://${host}`;
  if (!URL.canParse(value)) return undefined;
  const url = new URL(value);
  // Only the origin: a host header with a path, user info or a second value is no origin.
  if (url.origin === "null" || `${url.origin}/` !== url.href) return undefined;
  return url.origin;
}

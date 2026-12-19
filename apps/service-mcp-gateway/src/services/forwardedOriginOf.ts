/** A host the platform proxy forwards: one name or address with an optional port, nothing else. */
const HOST = /^(?:[a-z0-9.-]+|\[[0-9a-f:.]+\])(?::[0-9]{1,5})?$/iu;

/**
 * The tenant origin the platform proxy forwarded a request from
 * (`X-Forwarded-Proto` and `X-Forwarded-Host`, which it always sets from
 * the URL it served and never takes from the client), or `undefined`
 * without them or when they are not one `http` or `https` origin (a list,
 * a path, user info). The product JWT does not name the host, so this is
 * where the gateway learns the URL its clients use.
 *
 * @param headers - The headers of the request the platform proxy forwarded.
 * @returns The serialised origin in lowercase, or `undefined` without one valid forwarded origin.
 */
export function forwardedOriginOf(headers: Headers): string | undefined {
  const proto = headers.get("x-forwarded-proto");
  const host = headers.get("x-forwarded-host");
  if ((proto !== "http" && proto !== "https") || host === null || !HOST.test(host)) return undefined;
  const value = `${proto}://${host}`;
  return URL.canParse(value) ? new URL(value).origin : undefined;
}

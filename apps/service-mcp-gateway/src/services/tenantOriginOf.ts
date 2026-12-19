import { forwardedOriginOf } from "./forwardedOriginOf.ts";

/**
 * The origin clients reach the caller's tenant at, the same one the
 * platform names as its OAuth issuer and resource: the tenant origin the
 * platform proxy forwarded, which it builds from the URL it served.
 * `undefined` without one.
 *
 * @param headers - The headers of the request the platform proxy forwarded.
 * @returns The tenant origin, or `undefined` without a valid forwarded origin.
 */
export function tenantOriginOf(headers: Headers): string | undefined {
  return forwardedOriginOf(headers);
}

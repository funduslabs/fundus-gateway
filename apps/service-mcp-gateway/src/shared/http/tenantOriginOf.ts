import { forwardedOriginOf } from "./forwardedOriginOf.ts";

/**
 * The origin clients reach the caller's tenant at, the same one the
 * platform names as its OAuth issuer and resource: the tenant origin the
 * platform proxy forwarded, which it builds from the URL it served.
 * `undefined` without one.
 */
export function tenantOriginOf(headers: Headers): string | undefined {
  return forwardedOriginOf(headers);
}

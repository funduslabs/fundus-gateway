import { AsyncLocalStorage } from "node:async_hooks";
import type { PlatformIssuers, PlatformJwtVerifier } from "@fundusstack/server";

/** The tenant origin of the request whose JWT is being verified. */
const requestOrigin = new AsyncLocalStorage<string | undefined>();

/**
 * The issuers the gateway accepts: the issuer of a tenant is
 * `<tenant origin>/`, and the gateway knows only the origin the platform
 * proxy forwarded the request from. So a JWT is accepted only on the host of
 * its own tenant; there is no tenancy mode.
 */
export const tenantIssuers: PlatformIssuers = {
  issuerOf: () => {
    const origin = requestOrigin.getStore();
    return origin === undefined ? undefined : `${origin}/`;
  },
};

/**
 * The verifier of one request: `verifier` with `tenantIssuers` answering the
 * request's tenant origin.
 * @param verifier - The verifier created at start with `tenantIssuers`.
 * @param origin - The tenant origin of the request (`tenantOriginOf`), `undefined` without one.
 * @returns The verifier of the request.
 */
export function verifierOfOrigin(
  verifier: PlatformJwtVerifier,
  origin: string | undefined,
): PlatformJwtVerifier {
  return (token) => requestOrigin.run(origin, () => verifier(token));
}

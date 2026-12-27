import type { IPlatformJwtVerifier } from "@fundusstack/server-sdk/http";
import { requestOrigin } from "../constants/requestOrigin.ts";

/**
 * The verifier of one request: `verifier` with `tenantIssuers` answering the
 * request's tenant origin.
 * @param verifier - The verifier created at start with `tenantIssuers`.
 * @param origin - The tenant origin of the request (`tenantOriginOf`), `undefined` without one.
 * @returns The verifier of the request.
 */
export function verifierOfOrigin(
  verifier: IPlatformJwtVerifier,
  origin: string | undefined,
): IPlatformJwtVerifier {
  return (token) => requestOrigin.run(origin, () => verifier(token));
}

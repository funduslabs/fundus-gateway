import type { PlatformCaller } from "@fundusstack/server";
import type { ICaller } from "../interfaces/ICaller.ts";

/** `client_id` of the platform's browser sessions, which is not a client acting for the person. */
const SESSION_CLIENT_ID = "platform";

/** The claims of a verified JWT that `callerOf` reads beyond `PlatformCaller`. */
interface ITokenClaims {
  readonly exp?: unknown;
  readonly scope?: unknown;
}

/**
 * The gateway's caller from the verified platform JWT. The JWT names no kind
 * of principal, so a service account is recognised as RFC 9068 § 2.2 issues
 * its token: `sub` is its own `client_id` and nobody acts for it. Everything
 * else counts as a person and is pseudonymised (fail closed).
 * @param caller - The caller `authenticateProductRequest` verified.
 * @param token - The received JWT, already verified.
 * @returns The caller.
 */
export function callerOf(caller: PlatformCaller, token: string): ICaller {
  const isServiceAccount = caller.sub === caller.clientId && caller.act === undefined;
  const acting = !isServiceAccount && caller.clientId !== SESSION_CLIENT_ID;
  const claims = claimsOf(token);
  return {
    tenantId: caller.tenantId,
    principal: { type: isServiceAccount ? "service_account" : "user", id: caller.sub },
    ...(acting ? { actingClientId: caller.clientId } : {}),
    token,
    // Without `exp` the JWT is never reused.
    tokenExpiresAt: typeof claims.exp === "number" ? claims.exp * 1000 : 0,
    identity: JSON.stringify([
      caller.tenantId,
      caller.sub,
      caller.act?.sub ?? null,
      caller.clientId,
      typeof claims.scope === "string" ? claims.scope : null,
    ]),
  };
}

/** The payload of a verified JWT. */
function claimsOf(token: string): ITokenClaims {
  const payload = token.split(".")[1] ?? "";
  return JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as ITokenClaims;
}

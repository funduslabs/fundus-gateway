import type { IPlatformCaller } from "@fundusstack/server-sdk/http";
import type { ICaller } from "../interfaces/ICaller.ts";
import type { ITokenClaims } from "../interfaces/ITokenClaims.ts";
import { SESSION_CLIENT_ID } from "../constants/SESSION_CLIENT_ID.ts";

/**
 * The gateway's caller from the verified platform JWT. The JWT names no kind
 * of principal, so a service account is recognised as RFC 9068 § 2.2 issues
 * its token: `sub` is its own `client_id` and nobody acts for it. Everything
 * else counts as a person and is pseudonymised (fail closed).
 * @param caller - The caller `authenticateProductRequest` verified.
 * @param token - The received JWT, already verified.
 * @returns The caller.
 */
export function callerOf(caller: IPlatformCaller, token: string): ICaller {
  const isServiceAccount = caller.sub === caller.clientId && caller.act === undefined;
  const acting = !isServiceAccount && caller.clientId !== SESSION_CLIENT_ID;
  const claims = claimsOf(token);
  return {
    tenantId: caller.tenantId,
    principal: { type: isServiceAccount ? "service_account" : "user", id: caller.sub },
    ...(acting ? { actingClientId: caller.clientId } : {}),
    isConsoleSession: !isServiceAccount && isSession(caller),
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

/** Whether the JWT was issued for a browser session, in which nobody acts for the person. */
function isSession(caller: IPlatformCaller): boolean {
  return caller.clientId === SESSION_CLIENT_ID && caller.act === undefined;
}

/** The payload of a verified JWT. */
function claimsOf(token: string): ITokenClaims {
  const payload = token.split(".")[1] ?? "";
  const claims: unknown = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  return typeof claims === "object" && claims !== null ? claims : {};
}

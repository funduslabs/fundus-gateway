import type { PlatformCaller } from "@fundusstack/server";
import type { Caller } from "../interfaces/Caller.ts";

/** `client_id` of the platform's browser sessions, which is not a client acting for the person. */
const SESSION_CLIENT_ID = "platform";

/**
 * The gateway's caller from the verified platform JWT. The JWT names no kind
 * of principal, so a service account is recognised as RFC 9068 § 2.2 issues
 * its token: `sub` is its own `client_id` and nobody acts for it. Everything
 * else counts as a person and is pseudonymised (fail closed).
 * @param caller - The caller `authenticateProductRequest` verified.
 * @param token - The received JWT.
 * @returns The caller.
 */
export function callerOf(caller: PlatformCaller, token: string): Caller {
  const isServiceAccount = caller.sub === caller.clientId && caller.act === undefined;
  const acting = !isServiceAccount && caller.clientId !== SESSION_CLIENT_ID;
  return {
    tenantId: caller.tenantId,
    principal: { type: isServiceAccount ? "service_account" : "user", id: caller.sub },
    ...(acting ? { actingClientId: caller.clientId } : {}),
    token,
  };
}

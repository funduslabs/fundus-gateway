import type { ServiceCredentials } from "@fundusstack/platform-sdk";
import type { Caller } from "../../interfaces/Caller.ts";
import type { CallerCredentials } from "./interfaces/CallerCredentials.ts";

/** How long before its expiry a received JWT is no longer exchanged, as the SDK renews its JWTs. */
const RENEW_BEFORE_EXPIRY_MS = 10_000;

/** A received JWT that later requests of the same caller are exchanged with. */
interface SubjectToken {
  readonly token: string;
  readonly expiresAt: number;
}

/**
 * The gateway's calls to the platform for the caller of a request
 * (policy § 9.7 (1)): the received JWT is exchanged for one of the
 * platform (`token-exchange`), which keeps `sub` and `tenantId` and names
 * the gateway in `act`; the received JWT itself goes to no other service.
 * The platform proxy issues a new JWT for every request, so the first one
 * of a caller is kept until shortly before it expires, and later requests
 * with the same identity (tenant, `sub`, `act`, `client_id`) use the token
 * the SDK exchanged it for and caches. Only the token is reused, never a
 * decision: every check still asks the platform.
 * @param serviceCredentials - The gateway's credentials, which exchange and cache the tokens.
 * @returns The credentials of callers.
 */
export function createCallerCredentials(
  serviceCredentials: Pick<ServiceCredentials, "exchange">,
): CallerCredentials {
  const subjects = new Map<string, SubjectToken>();
  return {
    transportOf: (caller: Caller) => {
      const now = Date.now();
      const kept = subjects.get(caller.identity);
      if (kept !== undefined && now < kept.expiresAt - RENEW_BEFORE_EXPIRY_MS) {
        return serviceCredentials.exchange(kept.token);
      }
      for (const [identity, subject] of subjects) {
        if (subject.expiresAt - RENEW_BEFORE_EXPIRY_MS <= now) subjects.delete(identity);
      }
      subjects.set(caller.identity, { token: caller.token, expiresAt: caller.tokenExpiresAt });
      return serviceCredentials.exchange(caller.token);
    },
  };
}

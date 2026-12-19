import type { PlatformTransport, ReceiverOptions, ServiceCredentials } from "@fundusstack/platform-sdk";
import type { ICaller } from "../interfaces/ICaller.ts";
import type { ICallerCredentials } from "../interfaces/ICallerCredentials.ts";

/** How long before its `exp` a received JWT is no longer exchanged, as the SDK renews its JWTs. */
const RENEW_BEFORE_EXPIRY_MS = 10_000;

/** The receiver of a token when the call names none. */
const PLATFORM = "platform";

/** A received JWT that later requests of the same caller are exchanged with. */
interface ISubjectToken {
  readonly token: string;
  readonly expiresAt: number;
}

/**
 * The gateway's calls to another service for the caller of a request
 * (policy § 9.7 (1)): the received JWT is exchanged for one of the receiver
 * (`token-exchange`), which keeps `sub` and `tenantId` and names the
 * gateway in `act`; the received JWT itself goes to no other service.
 *
 * The platform proxy issues a new JWT for every request, so the first one
 * of a caller is kept and later requests use the token the SDK exchanged it
 * for and caches. An entry is keyed by the receiver and the caller's
 * identity (tenant, `sub`, `act`, `client_id`, `scope`), so no token serves
 * another tenant, principal, client, scope or receiver. It is used until
 * `RENEW_BEFORE_EXPIRY_MS` before the received JWT's `exp`, dropped when
 * the receiver answers `401` to its token, and at most `maxCallers` entries
 * are kept: the oldest goes first. Only the token is reused, never a
 * decision: every check still asks the platform. Nothing here is logged.
 * @param serviceCredentials - The gateway's credentials, which exchange and cache the tokens.
 * @param maxCallers - How many entries are kept at once.
 * @returns The credentials of callers.
 */
export function createCallerCredentials(
  serviceCredentials: Pick<ServiceCredentials, "exchange">,
  maxCallers: number,
): ICallerCredentials {
  const subjects = new Map<string, ISubjectToken>();
  const subjectOf = (key: string, caller: ICaller): ISubjectToken => {
    const now = Date.now();
    const kept = subjects.get(key);
    if (kept !== undefined && now < kept.expiresAt - RENEW_BEFORE_EXPIRY_MS) return kept;
    subjects.delete(key);
    for (const [other, subject] of subjects) {
      if (subject.expiresAt - RENEW_BEFORE_EXPIRY_MS <= now) subjects.delete(other);
    }
    // A Map iterates in insertion order: the first key is the oldest entry.
    for (const oldest of subjects.keys()) {
      if (subjects.size < maxCallers) break;
      subjects.delete(oldest);
    }
    const subject = { token: caller.token, expiresAt: caller.tokenExpiresAt };
    subjects.set(key, subject);
    return subject;
  };
  return {
    transportOf: (caller: ICaller, options?: ReceiverOptions): PlatformTransport => {
      const audience = options?.audience ?? PLATFORM;
      const key = JSON.stringify([audience, caller.identity]);
      const subject = subjectOf(key, caller);
      const exchanged = serviceCredentials.exchange(subject.token, { audience });
      return {
        credential: exchanged.credential,
        renew: (rejected) => {
          if (subjects.get(key) === subject) subjects.delete(key);
          exchanged.renew?.(rejected);
        },
      };
    },
  };
}

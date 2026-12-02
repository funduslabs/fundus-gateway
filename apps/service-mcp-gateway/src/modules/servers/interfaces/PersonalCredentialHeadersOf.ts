import type { ApplicationContext } from "../../../shared/interfaces/ApplicationContext.ts";

/**
 * Gives the headers of a person's connection to a server's target system
 * (ADR 0025 §9), for the definition checks of an `oauth_per_person` server
 * with its registrant's connection; `undefined` while that person has no
 * usable connection. The connections module provides it, so the servers
 * module does not depend on it.
 */
export type PersonalCredentialHeadersOf = (
  context: ApplicationContext,
  input: {
    readonly tenantId: string;
    readonly principalId: string;
    readonly server: { readonly id: string; readonly url: string; readonly configuredAt: Date | null };
    readonly signal: AbortSignal;
  },
) => Promise<Readonly<Record<string, string>> | undefined>;

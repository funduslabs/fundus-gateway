import type { IFetchFunction } from "@fundusstack/platform-sdk";

/**
 * How the gateway reaches the platform (`createPlatformConnection`): the
 * same for its API clients, its credentials, the JWKS of its JWT verifier,
 * its outbox targets and the confirmation of deletions.
 */
export interface IPlatformConnection {
  /** The platform's base URL, whose tenants issue the JWTs the gateway sends (`platformUrl` of the SDK). */
  readonly platformUrl: string;
  /** The address of the domain the demos are below (`platform.demos.baseUrl`), whose tenants issue such JWTs too. */
  readonly demoPlatformUrl?: string;
  /** The platform's internal address (`platform.internalUrl`), when the gateway calls it there. */
  readonly internalUrl?: string;
  /**
   * The `fetch` of every call to the platform with `internalUrl`: over
   * mutual TLS with the gateway's client certificate, to the internal
   * address whatever origin a request names. Absent without `internalUrl`
   * (the global `fetch`).
   */
  readonly fetch?: IFetchFunction;
  /** Where the JWT verifier reads the platform's JWKS. */
  readonly jwksUrl: string;
  /** Reads the JWKS over `fetch`; absent without `internalUrl` (the verifier's own). */
  readonly fetchJson?: (url: URL) => Promise<unknown>;
  /** Closes the connections of `fetch` once their requests have finished. */
  readonly close: () => Promise<void>;
}

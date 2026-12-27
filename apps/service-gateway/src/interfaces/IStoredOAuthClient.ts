import type { IOAuthClientCredentials } from "@fundusstack/server-sdk/secrets";

/**
 * The `IOAuthClientCredentials` of a target as `connections_target` stores
 * them in JSON: the client's expiry is written as a `Date` and read back as
 * its ISO 8601 text.
 */
export type IStoredOAuthClient = Omit<IOAuthClientCredentials, "clientSecretExpiresAt"> & {
  /** When a registered client's secret expires: a `Date` when written, its text when read; absent: never. */
  readonly clientSecretExpiresAt?: string | Date;
};

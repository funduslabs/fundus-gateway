import type { OAuthClientCredentials } from "@fundusstack/secrets";

/**
 * The `OAuthClientCredentials` of a target as `connections_target` stores
 * them in JSON: the client's expiry is written as a `Date` and read back as
 * its ISO 8601 text.
 */
export type IStoredOAuthClient = Omit<OAuthClientCredentials, "clientSecretExpiresAt"> & {
  /** When a registered client's secret expires: a `Date` when written, its text when read; absent: never. */
  readonly clientSecretExpiresAt?: string | Date;
};

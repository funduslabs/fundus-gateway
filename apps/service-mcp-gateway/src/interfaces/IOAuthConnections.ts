import type { IResult } from "@fundusstack/core";
import type { OAuthConnectionClient } from "@fundusstack/secrets";
import type { RequestError } from "@fundusstack/server";

/**
 * The OAuth clients of people's connections to target systems, one per
 * tenant with its data key. Made by `createOAuthConnections`; the client's
 * methods return the results of `@fundusstack/secrets`.
 */
export interface IOAuthConnections {
  /**
   * The client of a tenant: it encrypts with the tenant's data key and also
   * decrypts what `connections.encryptionKeys` encrypted before. Get it
   * before a database transaction where you can: the data key may be read
   * with a connection of its own.
   */
  clientOf(tenantId: string): Promise<IResult<OAuthConnectionClient, RequestError>>;
  /** Whether ciphertexts of `connections.encryptionKeys` may still be stored and need moving to data keys. */
  readonly hasPreviousKeyRing: boolean;
}

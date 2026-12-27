import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IOAuthConnectionClient } from "@fundusstack/server-sdk/secrets";
import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * The OAuth clients of people's connections to target systems, one per
 * tenant with its data key. Made by `createOAuthConnections`; the client's
 * methods return the results of `@fundusstack/server-sdk/secrets`.
 */
export interface IOAuthConnections {
  /**
   * The client of a tenant: it encrypts with the tenant's data key and also
   * decrypts what `connections.encryptionKeys` encrypted before. Get it
   * before a database transaction where you can: the data key may be read
   * with a connection of its own.
   */
  clientOf(tenantId: string): Promise<IResult<IOAuthConnectionClient, IRequestError>>;
  /** Whether ciphertexts of `connections.encryptionKeys` may still be stored and need moving to data keys. */
  readonly hasPreviousKeyRing: boolean;
}

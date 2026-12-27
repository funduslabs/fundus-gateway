import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IDataKeys, IKeyRing } from "@fundusstack/server-sdk/secrets";

/**
 * The data keys of the tenants, which encrypt what the gateway keeps
 * itself: the tokens of people's connections, the secrets of OAuth clients
 * it registered and the pseudonym keys. The master key of `keyManagement`
 * wraps them. Made by `createTenantKeys`; every method returns its failure.
 */
export interface ITenantKeys {
  /** The data keys of a tenant as a key ring, for the OAuth client of its connections; get it before a transaction. */
  keyRingOf(tenantId: string): Promise<IResult<IKeyRing, IRequestError>>;
  /** After a master key rotation: wraps the data key of every tenant again; returns how many. */
  rewrap(): Promise<IResult<number, IRequestError>>;
  /** The data keys of the tenants, which also encrypt their pseudonym keys. */
  readonly dataKeys: IDataKeys;
}

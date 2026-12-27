import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IApplicationContext } from "./IApplicationContext.ts";

/**
 * Gives the headers of a person's connection to a server's target system, for the definition checks of an `oauth_per_person` server
 * with its registrant's connection; `undefined` while that person has no
 * usable connection. The connections module provides it, so the servers
 * module does not depend on it.
 */
export interface IPersonalCredentialHeadersOf {
  (
    context: IApplicationContext,
    input: {
      readonly tenantId: string;
      readonly principalId: string;
      readonly server: { readonly id: string; readonly url: string; readonly configuredAt: Date | null };
      readonly signal: AbortSignal;
    },
  ): Promise<IResult<Readonly<Record<string, string>> | undefined, IRequestError>>;
}

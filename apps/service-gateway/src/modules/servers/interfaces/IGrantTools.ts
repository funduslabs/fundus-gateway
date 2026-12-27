import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IActor } from "@fundusstack/platform-sdk/core";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IToolGrant } from "./IToolGrant.ts";

/**
 * Grants `call` on tools of one server in the caller's tenant transaction
 * and returns the outbox message ids to apply after the commit. The
 * module `permissions` provides it (`recordToolGrants`), so the grants are
 * stored and revoked like every other grant; the route passes it in.
 */
export interface IGrantTools {
  (
    transaction: ITenantTransaction,
    input: {
      readonly serverId: string;
      readonly actor: IActor & { readonly type: "user" | "service_account" };
      readonly grants: readonly IToolGrant[];
    },
  ): Promise<IResult<readonly string[], IRequestError>>;
}

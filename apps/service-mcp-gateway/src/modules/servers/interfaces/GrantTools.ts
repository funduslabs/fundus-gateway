import type { IResult } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { Actor } from "@fundusstack/core";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { ToolGrant } from "./ToolGrant.ts";

/**
 * Grants `call` on tools of one server in the caller's tenant transaction
 * and returns the outbox message ids to apply after the commit. The
 * module `permissions` provides it (`recordToolGrants`), so the grants are
 * stored and revoked like every other grant; the route passes it in.
 */
export type GrantTools = (
  transaction: TenantTransaction,
  input: {
    readonly serverId: string;
    readonly actor: Actor & { readonly type: "user" | "service_account" };
    readonly grants: readonly ToolGrant[];
  },
) => Promise<IResult<string[], RequestError>>;

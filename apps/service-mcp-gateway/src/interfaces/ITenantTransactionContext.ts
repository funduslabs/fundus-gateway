import type { IPlatformCaller } from "@fundusstack/server-sdk/http";
import type { IDatabaseContext } from "./IDatabaseContext.ts";

/**
 * What `withTenantTransaction` reads from the request context: the pool and
 * the caller of the verified platform JWT, the only source of the tenant.
 */
export interface ITenantTransactionContext extends IDatabaseContext {
  /** The caller; its `tenantId` becomes the tenant of the transaction. */
  readonly caller: Pick<IPlatformCaller, "tenantId">;
}

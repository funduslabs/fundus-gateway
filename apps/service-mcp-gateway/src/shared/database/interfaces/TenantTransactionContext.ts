import type { PlatformCaller } from "@fundusstack/server";
import type { DatabaseContext } from "./DatabaseContext.ts";

/**
 * What `withTenantTransaction` reads from the request context: the pool and
 * the caller of the verified platform JWT, the only source of the tenant.
 */
export interface TenantTransactionContext extends DatabaseContext {
  /** The caller; its `tenantId` becomes the tenant of the transaction. */
  readonly caller: Pick<PlatformCaller, "tenantId">;
}

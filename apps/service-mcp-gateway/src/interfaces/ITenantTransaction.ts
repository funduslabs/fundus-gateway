import type { IGatewayTransaction } from "./IGatewayTransaction.ts";

/**
 * The context of every repository function: an open transaction in which
 * row-level security admits only the rows of `tenantId`. Created by
 * `withTenantTransaction`; repositories still filter by `tenantId`
 * themselves.
 */
export interface ITenantTransaction {
  /** The tenant every row read or written belongs to. */
  readonly tenantId: string;
  /** The open transaction. */
  readonly database: IGatewayTransaction;
}

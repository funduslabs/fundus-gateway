import type { ITenantTransaction } from "./ITenantTransaction.ts";

/** The names of a tenant's resources by id; a module provides it in `IOverviewReads`. */
export interface INamesOf {
  /**
   * Reads the names.
   * @param transaction - A transaction of the tenant whose resources are named.
   * @param ids - The ids of the resources.
   * @returns The name of each id found; an id without a resource has no entry.
   */
  (transaction: ITenantTransaction, ids: readonly string[]): Promise<ReadonlyMap<string, string>>;
}

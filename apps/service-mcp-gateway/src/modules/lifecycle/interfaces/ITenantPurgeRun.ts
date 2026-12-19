import type { IApplicationContext } from "../../../interfaces/IApplicationContext.ts";

/** One delivery's run of a tenant purge: the context, the tenant and the token of the delivery's lease. */
export interface ITenantPurgeRun {
  /** The application context with the lifecycle's purge steps and the pseudonymizer. */
  readonly context: IApplicationContext;
  /** The tenant to purge. */
  readonly tenantId: string;
  /** The token of this delivery's lease on the purge. */
  readonly leaseToken: string;
}

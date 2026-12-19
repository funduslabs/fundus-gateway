import type { IResult } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { ApplicationContext } from "./ApplicationContext.ts";
import type { PersonErasureStep } from "./PersonErasureStep.ts";
import type { TenantPurgeStep } from "./TenantPurgeStep.ts";
import type { TenantTransaction } from "./TenantTransaction.ts";

/**
 * What the lifecycle module runs of the other modules when the platform
 * reports a change of a tenant or a person. The Nitro plugin collects it
 * and the application context carries it, so that the lifecycle module
 * imports no other module (07 Code style § 7.8 (4)).
 */
export interface LifecycleOperations {
  /** The steps of the tenant purge, in the order of `lifecycleOrder.tenantPurge`. */
  readonly tenantPurge: readonly TenantPurgeStep[];
  /** The steps of the erasure of a person, in the order of `lifecycleOrder.personErasure`. */
  readonly personErasure: readonly PersonErasureStep[];
  /** Revokes a deactivated person's connections and returns how many; connections'. */
  readonly revokeConnectionsOfPerson: (
    context: ApplicationContext,
    transaction: TenantTransaction,
    input: { readonly userId: string },
  ) => Promise<IResult<number, RequestError>>;
  /** Pauses or resumes the tenant's definition checks and returns how many changed; servers'. */
  readonly pauseDefinitionChecks: (
    transaction: TenantTransaction,
    input: { readonly paused: boolean },
  ) => Promise<number>;
}

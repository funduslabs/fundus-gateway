import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IApplicationContext } from "./IApplicationContext.ts";
import type { IPersonErasureStep } from "./IPersonErasureStep.ts";
import type { ITenantPurgeStep } from "./ITenantPurgeStep.ts";
import type { ITenantTransaction } from "./ITenantTransaction.ts";

/**
 * What the lifecycle module runs of the other modules when the platform
 * reports a change of a tenant or a person. The Nitro plugin collects it
 * and the application context carries it, so that the lifecycle module
 * imports no other module (07 Code style § 7.8 (4)).
 */
export interface ILifecycleOperations {
  /** The steps of the tenant purge, in the order of `lifecycleOrder.tenantPurge`. */
  readonly tenantPurge: readonly ITenantPurgeStep[];
  /** The steps of the erasure of a person, in the order of `lifecycleOrder.personErasure`. */
  readonly personErasure: readonly IPersonErasureStep[];
  /** Revokes a deactivated person's connections and returns how many; connections'. */
  readonly revokeConnectionsOfPerson: (
    context: IApplicationContext,
    transaction: ITenantTransaction,
    input: { readonly userId: string },
  ) => Promise<IResult<number, IRequestError>>;
  /** Pauses or resumes the tenant's definition checks and returns how many changed; servers'. */
  readonly pauseDefinitionChecks: (
    transaction: ITenantTransaction,
    input: { readonly isPaused: boolean },
  ) => Promise<number>;
  /** Provisions the tenant's gateway once the platform enabled it, unless it exists; gateway's. */
  readonly provisionGateway: (
    context: IApplicationContext,
    tenantId: string,
  ) => Promise<IResult<void, IRequestError>>;
}

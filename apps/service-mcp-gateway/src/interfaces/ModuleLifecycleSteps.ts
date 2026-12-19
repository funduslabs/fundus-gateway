import type { PersonErasureStep } from "./PersonErasureStep.ts";
import type { TenantPurgeStep } from "./TenantPurgeStep.ts";

/**
 * What one module contributes to the lifecycle of tenants and people: the
 * step that purges its rows and its named steps of the erasure of a
 * person. `lifecycleOrder` names each of them, `orderLifecycleSteps` puts
 * them in that order.
 */
export interface ModuleLifecycleSteps {
  /** Deletes a batch of the module's rows of the tenant. */
  readonly tenantPurge?: TenantPurgeStep;
  /** The module's steps of the erasure of a person, by name. */
  readonly personErasure?: Readonly<Record<string, PersonErasureStep>>;
}

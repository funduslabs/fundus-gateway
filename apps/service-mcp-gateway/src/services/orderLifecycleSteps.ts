import { err, type IError, type IResult, ok } from "@fundusstack/core";
import { LIFECYCLE_ORDER } from "../constants/LIFECYCLE_ORDER.ts";
import type { ILifecycleOperations } from "../interfaces/ILifecycleOperations.ts";
import type { IModuleLifecycleSteps } from "../interfaces/IModuleLifecycleSteps.ts";
import type { IPersonErasureStep } from "../interfaces/IPersonErasureStep.ts";
import type { ITenantPurgeStep } from "../interfaces/ITenantPurgeStep.ts";

/** `invalid_config`: the registered steps and `lifecycleOrder` differ; the service does not start. */
function invalidLifecycleSteps(detail: string): IError {
  return { code: "invalid_config", detail };
}

/**
 * Puts the modules' registered lifecycle steps in the order of
 * `lifecycleOrder`. A step the order names that no module registered, or a
 * registered step the order does not name, is an error, so that no
 * module's data is skipped without a sign.
 *
 * @param registered - Each module's steps, by module name.
 * @returns The ordered steps, or `invalid_config` naming every step that differs.
 */
export function orderLifecycleSteps(
  registered: Readonly<Record<string, IModuleLifecycleSteps>>,
): IResult<Pick<ILifecycleOperations, "tenantPurge" | "personErasure">, IError> {
  const missing: string[] = [];
  const tenantPurge: ITenantPurgeStep[] = [];
  for (const module of LIFECYCLE_ORDER.tenantPurge) {
    const step = registered[module]?.tenantPurge;
    if (step === undefined) missing.push(`tenant purge of ${module}`);
    else tenantPurge.push(step);
  }
  const personErasure: IPersonErasureStep[] = [];
  for (const name of LIFECYCLE_ORDER.personErasure) {
    const [module = "", stepName = ""] = name.split("/");
    const step = registered[module]?.personErasure?.[stepName];
    if (step === undefined) missing.push(`erasure step ${name}`);
    else personErasure.push(step);
  }
  const ordered: ReadonlySet<string> = new Set<string>([
    ...LIFECYCLE_ORDER.tenantPurge.map((module) => `tenant purge of ${module}`),
    ...LIFECYCLE_ORDER.personErasure.map((name) => `erasure step ${name}`),
  ]);
  const unordered: string[] = [];
  for (const [module, steps] of Object.entries(registered)) {
    if (steps.tenantPurge !== undefined && !ordered.has(`tenant purge of ${module}`))
      unordered.push(`tenant purge of ${module}`);
    for (const stepName of Object.keys(steps.personErasure ?? {}))
      if (!ordered.has(`erasure step ${module}/${stepName}`))
        unordered.push(`erasure step ${module}/${stepName}`);
  }
  if (missing.length > 0 || unordered.length > 0) {
    const problems = [
      ...(missing.length > 0 ? [`not registered: ${missing.join(", ")}`] : []),
      ...(unordered.length > 0 ? [`missing from lifecycleOrder: ${unordered.join(", ")}`] : []),
    ];
    return err(
      invalidLifecycleSteps(`The lifecycle steps of the modules are incomplete; ${problems.join("; ")}.`),
    );
  }
  return ok({ tenantPurge, personErasure });
}

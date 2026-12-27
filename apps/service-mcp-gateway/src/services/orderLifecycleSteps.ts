import { err, type IError, type IResult, ok } from "@fundusstack/platform-sdk/core";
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
 * The tenant purge steps in the order of `lifecycleOrder.tenantPurge`, and those no module registered.
 *
 * @param registered - Each module's steps, by module name.
 * @returns The ordered steps and the missing ones.
 */
function tenantPurgeOf(registered: Readonly<Record<string, IModuleLifecycleSteps>>): {
  readonly steps: ITenantPurgeStep[];
  readonly missing: string[];
} {
  const steps: ITenantPurgeStep[] = [];
  const missing: string[] = [];
  for (const module of LIFECYCLE_ORDER.tenantPurge) {
    const step = registered[module]?.tenantPurge;
    if (step === undefined) missing.push(`tenant purge of ${module}`);
    else steps.push(step);
  }
  return { steps, missing };
}

/**
 * The erasure steps in the order of `lifecycleOrder.personErasure`, and those no module registered.
 *
 * @param registered - Each module's steps, by module name.
 * @returns The ordered steps and the missing ones.
 */
function personErasureOf(registered: Readonly<Record<string, IModuleLifecycleSteps>>): {
  readonly steps: IPersonErasureStep[];
  readonly missing: string[];
} {
  const steps: IPersonErasureStep[] = [];
  const missing: string[] = [];
  for (const name of LIFECYCLE_ORDER.personErasure) {
    const [module = "", stepName = ""] = name.split("/");
    const step = registered[module]?.personErasure?.[stepName];
    if (step === undefined) missing.push(`erasure step ${name}`);
    else steps.push(step);
  }
  return { steps, missing };
}

/**
 * The registered steps `lifecycleOrder` does not name.
 *
 * @param registered - Each module's steps, by module name.
 * @returns The unordered steps, by module.
 */
function unorderedOf(registered: Readonly<Record<string, IModuleLifecycleSteps>>): string[] {
  const ordered: ReadonlySet<string> = new Set<string>([
    ...LIFECYCLE_ORDER.tenantPurge.map((module) => `tenant purge of ${module}`),
    ...LIFECYCLE_ORDER.personErasure.map((name) => `erasure step ${name}`),
  ]);
  return Object.entries(registered).flatMap(([module, steps]) =>
    [
      ...(steps.tenantPurge === undefined ? [] : [`tenant purge of ${module}`]),
      ...Object.keys(steps.personErasure ?? {}).map((stepName) => `erasure step ${module}/${stepName}`),
    ].filter((step) => !ordered.has(step)),
  );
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
  const tenantPurge = tenantPurgeOf(registered);
  const personErasure = personErasureOf(registered);
  const missing = [...tenantPurge.missing, ...personErasure.missing];
  const unordered = unorderedOf(registered);
  if (missing.length > 0 || unordered.length > 0) {
    const problems = [
      ...(missing.length > 0 ? [`not registered: ${missing.join(", ")}`] : []),
      ...(unordered.length > 0 ? [`missing from lifecycleOrder: ${unordered.join(", ")}`] : []),
    ];
    return err(
      invalidLifecycleSteps(`The lifecycle steps of the modules are incomplete; ${problems.join("; ")}.`),
    );
  }
  return ok({ tenantPurge: tenantPurge.steps, personErasure: personErasure.steps });
}

import type { ICaller } from "../../../interfaces/ICaller.ts";
import type { ICallerResource } from "../interfaces/ICallerResource.ts";

/**
 * Turns the verified caller of a request into its `callers` resource; the JWT itself never leaves.
 *
 * @param caller - The caller verified from the request's platform JWT.
 * @returns The resource with the principal's ID, its tenant, principal type and acting client.
 */
export function callerResourceOf(caller: ICaller): ICallerResource {
  return {
    type: "callers",
    id: caller.principal.id,
    attributes: {
      tenantId: caller.tenantId,
      principalType: caller.principal.type,
      actingClientId: caller.actingClientId ?? null,
    },
  };
}

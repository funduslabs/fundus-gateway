import type { Caller } from "../../../shared/interfaces/Caller.ts";
import type { CallerResource } from "../interfaces/CallerResource.ts";

/** Turns the verified caller of a request into its `callers` resource; the JWT itself never leaves. */
export function callerResourceOf(caller: Caller): CallerResource {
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

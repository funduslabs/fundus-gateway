import type { ICaller } from "../../../interfaces/ICaller.ts";
import type { ICallerResource } from "../interfaces/ICallerResource.ts";

/** Turns the verified caller of a request into its `callers` resource; the JWT itself never leaves. */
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

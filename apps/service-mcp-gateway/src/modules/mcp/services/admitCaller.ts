import { objectPermissions } from "@funduslabs/mcp-gateway-contracts";
import { holdsObjectPermission } from "../../../shared/access/holdsObjectPermission.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { isCallerStopped } from "../../kill_switches/index.ts";
import type { JsonRpcErrorObject } from "../interfaces/JsonRpcErrorObject.ts";
import { admissionRefusalOf } from "./admissionRefusalOf.ts";
import { measureAuthorization } from "./measureAuthorization.ts";

/**
 * `gateway#admitted` on its own, checked without a cache (ADR 0001 §3, ADR
 * 0002 §2.5): the caller holds `mcp_gateway.use` and no kill switch
 * stopped them, neither in SpiceDB nor, for a stop SpiceDB has not applied
 * yet, in PostgreSQL (`isCallerStopped`, asked at the same time).
 * `undefined` when admitted; otherwise the refusal
 * (`admissionRefusalOf`). Methods that evaluate permissions on items ask
 * it in their own evaluation instead (`evaluateForCaller`). Timed for the
 * MCP `method` (`measureAuthorization`).
 */
export async function admitCaller(
  context: RequestContext,
  method: string,
): Promise<JsonRpcErrorObject | undefined> {
  const [admitted, stopped] = await Promise.all([
    measureAuthorization(context.telemetry, method, () =>
      holdsObjectPermission(context, objectPermissions.gatewayAdmitted, context.caller.tenantId),
    ),
    isCallerStopped(context),
  ]);
  if (admitted && !stopped) return undefined;
  return admissionRefusalOf(context, method);
}

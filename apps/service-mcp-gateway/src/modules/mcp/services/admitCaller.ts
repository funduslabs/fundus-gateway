import { objectPermissions } from "@fundusstack/mcp-gateway-authz";
import { holdsObjectPermission } from "../../../shared/access/holdsObjectPermission.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import type { JsonRpcErrorObject } from "../interfaces/JsonRpcErrorObject.ts";
import { admissionRefusalOf } from "./admissionRefusalOf.ts";
import { measureAuthorization } from "./measureAuthorization.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";

/**
 * `gateway#admitted` on its own, checked without a cache: the caller holds `mcp-gateway.use` and no kill switch
 * stopped them, as SpiceDB alone answers (the exclusion
 * `gateway#blocked`). `undefined` when admitted; otherwise the refusal
 * (`admissionRefusalOf`). Methods that evaluate permissions on items ask
 * it in their own evaluation instead (`evaluateForCaller`). Timed for the
 * MCP `method` (`measureAuthorization`).
 */
export async function admitCaller(
  context: RequestContext,
  method: string,
): Promise<JsonRpcErrorObject | undefined> {
  const admitted = await measureAuthorization(context.telemetry, method, () =>
    holdsObjectPermission(context, objectPermissions.gatewayAdmitted, context.caller.tenantId).then(valueOf),
  );
  if (admitted) return undefined;
  return admissionRefusalOf(context, method);
}

import { type IResult, ok } from "@fundusstack/core";
import { OBJECT_PERMISSIONS } from "@fundusstack/mcp-gateway-authz";
import type { RequestError } from "@fundusstack/server";
import { holdsObjectPermission } from "../../../services/holdsObjectPermission.ts";
import type { RequestContext } from "../../../interfaces/RequestContext.ts";
import type { JsonRpcErrorObject } from "../../../interfaces/JsonRpcErrorObject.ts";
import { admissionRefusalOf } from "./admissionRefusalOf.ts";
import { measureAuthorization } from "./measureAuthorization.ts";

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
): Promise<IResult<JsonRpcErrorObject | undefined, RequestError>> {
  const admitted = await measureAuthorization(context.telemetry, method, () =>
    holdsObjectPermission(context, OBJECT_PERMISSIONS.gatewayAdmitted, context.caller.tenantId),
  );
  if (!admitted.isOk) return admitted;
  if (admitted.value) return ok(undefined);
  return admissionRefusalOf(context, method);
}

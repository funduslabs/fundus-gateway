import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import { OBJECT_PERMISSIONS } from "../../../constants/OBJECT_PERMISSIONS.ts";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { holdsObjectPermission } from "../../../services/holdsObjectPermission.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { IJsonRpcErrorObject } from "../../../interfaces/IJsonRpcErrorObject.ts";
import { admissionRefusalOf } from "./admissionRefusalOf.ts";
import { measureAuthorization } from "./measureAuthorization.ts";

/**
 * `gateway#admitted` on its own, checked without a cache: the caller holds `gateway.use` and no kill switch
 * stopped them, as SpiceDB alone answers (the exclusion
 * `gateway#blocked`). `undefined` when admitted; otherwise the refusal
 * (`admissionRefusalOf`). Methods that evaluate permissions on items ask
 * it in their own evaluation instead (`evaluateForCaller`). Timed for the
 * MCP `method` (`measureAuthorization`).
 *
 * @param context - The request's context with the caller.
 * @param method - The MCP method the check is timed for.
 * @returns Undefined for an admitted caller, the refusal otherwise, or an error when SpiceDB could not be asked.
 */
export async function admitCaller(
  context: IRequestContext,
  method: string,
): Promise<IResult<IJsonRpcErrorObject | undefined, IRequestError>> {
  const admitted = await measureAuthorization(context.telemetry, method, () =>
    holdsObjectPermission(context, OBJECT_PERMISSIONS.gatewayAdmitted, context.caller.tenantId),
  );
  if (!admitted.isOk) return admitted;
  if (admitted.value) return ok(undefined);
  return admissionRefusalOf(context, method);
}

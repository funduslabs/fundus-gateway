import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import type { ICaller } from "../interfaces/ICaller.ts";
import { jsonApi } from "./jsonApi.ts";
import type { IResourceAttributes } from "../interfaces/IResourceAttributes.ts";

/** The operation `toCaller` reads, for errors. */
const OPERATION = "GET /v1/me";

/**
 * The caller of a `callers` resource object. Every attribute is checked,
 * since hooks and automation decide on the principal and tenant it names;
 * anything else is a malformed answer.
 *
 * @param value - The resource object as the gateway answered it.
 * @returns The caller, or `internal` (`502`) for a malformed answer.
 */
export function toCaller(value: unknown): IResult<ICaller, ApiError> {
  const callerResource = jsonApi.toResource<IResourceAttributes>(value, {
    operation: OPERATION,
    type: "callers",
  });
  if (!callerResource.isOk) return callerResource;
  const caller = callerResource.value;
  if (
    typeof caller.tenantId !== "string" ||
    caller.tenantId === "" ||
    (caller.principalType !== "user" && caller.principalType !== "service_account") ||
    (caller.actingClientId !== null && typeof caller.actingClientId !== "string")
  ) {
    return err(jsonApi.malformedAnswer(OPERATION));
  }
  return ok({
    id: caller.id,
    tenantId: caller.tenantId,
    principalType: caller.principalType,
    actingClientId: caller.actingClientId,
  });
}

import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import type { Caller } from "../interfaces/Caller.ts";
import { jsonApi } from "../http/jsonApi.ts";

/** The operation `toCaller` reads, for errors. */
const operation = "GET /v1/me";

/**
 * The caller of a `callers` resource object. Every attribute is checked,
 * since hooks and automation decide on the principal and tenant it names;
 * anything else is a malformed answer.
 */
export function toCaller(value: unknown): IResult<Caller, ApiError> {
  const callerResource = jsonApi.toResource<Record<string, unknown>>(value, { operation, type: "callers" });
  if (!callerResource.isOk) return callerResource;
  const caller = callerResource.value;
  if (
    typeof caller.tenantId !== "string" ||
    caller.tenantId === "" ||
    (caller.principalType !== "user" && caller.principalType !== "service_account") ||
    (caller.actingClientId !== null && typeof caller.actingClientId !== "string")
  ) {
    return err(jsonApi.malformedAnswer(operation));
  }
  return ok({
    id: caller.id as string,
    tenantId: caller.tenantId,
    principalType: caller.principalType,
    actingClientId: caller.actingClientId,
  });
}

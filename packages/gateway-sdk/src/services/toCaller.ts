import type { IApiError } from "@fundusstack/platform-sdk/api";
import type { IResult } from "@fundusstack/platform-sdk/core";
import { z } from "zod";
import type { ICaller } from "../interfaces/ICaller.ts";
import { jsonApi } from "./jsonApi.ts";

/** The caller with its id: the tenant, the principal type and the acting OAuth application, if any. */
const callerSchema: z.ZodType<ICaller> = z.object({
  id: z.string(),
  tenantId: z.string().min(1),
  principalType: z.enum(["user", "service_account"]),
  actingClientId: z.string().nullable(),
});

/**
 * The caller of a `callers` resource object. Every attribute is checked,
 * since hooks and automation decide on the principal and tenant it names;
 * anything else is a malformed answer.
 *
 * @param value - The resource object as the gateway answered it.
 * @returns The caller, or `internal` (`502`) for a malformed answer.
 */
export function toCaller(value: unknown): IResult<ICaller, IApiError> {
  return jsonApi.toResource(value, { operation: "GET /v1/me", type: "callers", schema: callerSchema });
}

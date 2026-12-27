import type { IApiError } from "@fundusstack/platform-sdk/api";
import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import { z } from "zod";
import { jsonApi } from "./jsonApi.ts";
import { principalSchema } from "../schemas/principalSchema.ts";
import type { IToolPermissionCheck } from "../interfaces/IToolPermissionCheck.ts";

/** The operation `toToolPermissionCheck` reads, for errors. */
const OPERATION = "GET /v1/tools/{id}/permission-check";

/** The attributes of a check: every answer and the subject asked about; its id is dropped. */
const toolPermissionCheckSchema: z.ZodType<Omit<IToolPermissionCheck, "toolId">> = z.object({
  subject: principalSchema,
  isAllowed: z.boolean(),
  canCall: z.boolean(),
  isGranted: z.boolean(),
  isAvailable: z.boolean(),
  isAdmitted: z.boolean(),
});

/**
 * The check of a `tool-permission-checks` resource object; one without every answer is malformed.
 *
 * @param value - The resource object as the gateway answered it.
 * @param toolId - The tool asked about, which the answer carries only in its URL.
 * @returns The check, or `internal` (`502`) for a malformed answer.
 */
export function toToolPermissionCheck(
  value: unknown,
  toolId: string,
): IResult<IToolPermissionCheck, IApiError> {
  const check = jsonApi.toResource(value, {
    operation: OPERATION,
    type: "tool-permission-checks",
    schema: toolPermissionCheckSchema,
  });
  if (!check.isOk) return check;
  return ok({ ...check.value, toolId });
}

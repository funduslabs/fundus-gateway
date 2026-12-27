import type { IApiError } from "@fundusstack/platform-sdk/api";
import type { IResult } from "@fundusstack/platform-sdk/core";
import { z } from "zod";
import type { ISettingChange } from "../interfaces/ISettingChange.ts";
import { principalSchema } from "../schemas/principalSchema.ts";
import { settingValueSchema } from "../schemas/settingValueSchema.ts";
import { timestampSchema } from "../schemas/timestampSchema.ts";
import { jsonApi } from "./jsonApi.ts";

/** The attributes of a change with its id; a setting this version does not know stays as the gateway sent it. */
const settingChangeSchema: z.ZodType<ISettingChange> = z.object({
  id: z.string(),
  setting: z.custom<ISettingChange["setting"]>((value) => typeof value === "string"),
  previousValue: settingValueSchema,
  newValue: settingValueSchema,
  changedBy: principalSchema,
  changedAt: timestampSchema,
});

/**
 * The change of a `setting-changes` resource object; anything else is a malformed answer of `operation`.
 *
 * @param value - The resource object as the gateway answered it.
 * @param operation - The operation that read it, for the error.
 * @returns The change, or `internal` (`502`) for a malformed answer.
 */
export function toSettingChange(value: unknown, operation: string): IResult<ISettingChange, IApiError> {
  return jsonApi.toResource(value, { operation, type: "setting-changes", schema: settingChangeSchema });
}

import type { IApiError } from "@fundusstack/platform-sdk/api";
import type { IResult } from "@fundusstack/platform-sdk/core";
import { z } from "zod";
import type { ISettings } from "../interfaces/ISettings.ts";
import { jsonApi } from "./jsonApi.ts";

/** The attributes of the settings with their id. */
const settingsSchema: z.ZodType<ISettings> = z.object({
  id: z.string(),
  isSecondApproverRequired: z.boolean(),
});

/**
 * The settings of a `settings` resource object; anything else is a malformed answer of `operation`.
 *
 * @param value - The resource object as the gateway answered it.
 * @param operation - The operation that read it, for the error.
 * @returns The settings, or `internal` (`502`) for a malformed answer.
 */
export function toSettings(value: unknown, operation: string): IResult<ISettings, IApiError> {
  return jsonApi.toResource(value, { operation, type: "settings", schema: settingsSchema });
}

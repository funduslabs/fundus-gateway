import type { IApiError } from "@fundusstack/platform-sdk/api";
import type { IResult } from "@fundusstack/platform-sdk/core";
import { z } from "zod";
import { jsonApi } from "./jsonApi.ts";
import { localizedTextSchema } from "../schemas/localizedTextSchema.ts";
import { uncheckedSchema } from "../schemas/uncheckedSchema.ts";
import type { ITemplate } from "../interfaces/ITemplate.ts";

/** The URL of a template: its pattern and its variables. */
const templateUrlSchema = z.object({
  pattern: z.string(),
  variables: z.array(
    z.object({ name: z.string(), label: localizedTextSchema, pattern: z.string(), example: z.string() }),
  ),
});

/** A recommended permission of a template. */
const recommendationSchema = z.object({
  id: z.string(),
  audience: z.enum(["everyone", "selected_teams"]),
  tools: z.array(z.string()),
  description: localizedTextSchema,
});

/**
 * A template with its id: what a caller builds a registration from
 * (version, names, URL, credential mode, recommendations) is checked. A
 * gateway before `toolDescriptions` answers without them: none.
 */
const templateSchema: z.ZodType<ITemplate> = z.object({
  id: z.string(),
  version: z.number(),
  vendor: z.string(),
  name: z.string(),
  description: localizedTextSchema,
  checkedAt: uncheckedSchema<ITemplate["checkedAt"]>(),
  transport: uncheckedSchema<ITemplate["transport"]>(),
  url: templateUrlSchema,
  // Any text: the mode itself is not checked.
  credentialMode: z.custom<ITemplate["credentialMode"]>((mode) => typeof mode === "string"),
  oauth: uncheckedSchema<ITemplate["oauth"]>(),
  suggestedPrefix: z.string(),
  recommendedPermissions: z.array(recommendationSchema),
  toolDescriptions: z.record(z.string(), localizedTextSchema).default({}),
});

/**
 * The template of a `templates` resource object. What a caller builds a
 * registration from is checked (version, names, URL, credential mode,
 * recommendations); anything else is a malformed answer of `operation`.
 *
 * @param value - The resource object as the gateway answered it.
 * @param operation - The operation that read it, for the error.
 * @returns The template, or `internal` (`502`) for a malformed answer.
 */
export function toTemplate(value: unknown, operation: string): IResult<ITemplate, IApiError> {
  return jsonApi.toResource(value, { operation, type: "templates", schema: templateSchema });
}

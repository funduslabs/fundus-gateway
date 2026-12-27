import type { IApiError } from "@fundusstack/platform-sdk/api";
import type { IResult } from "@fundusstack/platform-sdk/core";
import { z } from "zod";
import { jsonApi } from "./jsonApi.ts";
import { jsonObjectSchema } from "../schemas/jsonObjectSchema.ts";
import { timestampSchema } from "../schemas/timestampSchema.ts";
import type { ITool } from "../interfaces/ITool.ts";

/** A tool with its id: its names, schemas, annotations, title and description, its status, pin and times. */
const toolSchema: z.ZodType<ITool> = z.object({
  id: z.string(),
  name: z.string(),
  exposedName: z.string(),
  title: z.string().nullable(),
  description: z.string().nullable(),
  inputSchema: jsonObjectSchema,
  outputSchema: jsonObjectSchema.nullable(),
  annotations: jsonObjectSchema.nullable(),
  status: z.enum(["pending_approval", "approved", "changed", "rejected"]),
  definitionHash: z.string(),
  approvedDefinitionHash: z.string().nullable(),
  approvedAt: timestampSchema.nullable(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

/**
 * The tool of a `tools` resource object; one without its names, input schema or pin is a malformed answer.
 *
 * @param value - The resource object as the gateway answered it.
 * @returns The tool, or `internal` (`502`) for a malformed answer.
 */
export function toTool(value: unknown): IResult<ITool, IApiError> {
  return jsonApi.toResource(value, {
    operation: "GET /v1/servers/{id}/tools",
    type: "tools",
    schema: toolSchema,
  });
}

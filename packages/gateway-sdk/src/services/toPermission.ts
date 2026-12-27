import type { IApiError } from "@fundusstack/platform-sdk/api";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { z } from "zod";
import { jsonApi } from "./jsonApi.ts";
import { relatedId } from "./relatedId.ts";
import { relationshipsOf } from "./relationshipsOf.ts";
import { timestampSchema } from "../schemas/timestampSchema.ts";
import type { IPermission } from "../interfaces/IPermission.ts";

/** The attributes of a grant with its id: everything a caller decides on. */
const permissionSchema: z.ZodType<Omit<IPermission, "serverId" | "toolId">> = z.object({
  id: z.string(),
  access: z.enum(["tools", "prompts", "resources", "sampling"]),
  subject: z.object({
    type: z.enum(["user", "service_account", "team"]),
    id: z.string(),
    shouldIncludeSubteams: z.boolean(),
  }),
  status: z.enum(["active", "revoking"]),
  createdAt: timestampSchema,
});

/**
 * The grant of a `permissions` resource object, with the ids of its server
 * and tool. Every attribute a caller decides on is checked; anything else
 * is a malformed answer of `operation`.
 *
 * @param value - The resource object as the gateway answered it.
 * @param operation - The operation that read it, for the error.
 * @returns The grant, or `internal` (`502`) for a malformed answer.
 */
export function toPermission(value: unknown, operation: string): IResult<IPermission, IApiError> {
  const relationships = relationshipsOf(value);
  const permission = jsonApi.toResource(value, { operation, type: "permissions", schema: permissionSchema });
  if (!permission.isOk) return permission;
  const serverId = relatedId(relationships["server"], "servers");
  const toolId = relatedId(relationships["tool"], "tools");
  if (typeof serverId !== "string" || toolId === undefined) return err(jsonApi.malformedAnswer(operation));
  return ok({ ...permission.value, serverId, toolId });
}

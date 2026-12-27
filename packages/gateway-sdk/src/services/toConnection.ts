import type { IApiError } from "@fundusstack/platform-sdk/api";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { z } from "zod";
import { jsonApi } from "./jsonApi.ts";
import { relatedId } from "./relatedId.ts";
import { relationshipsOf } from "./relationshipsOf.ts";
import { timestampSchema } from "../schemas/timestampSchema.ts";
import type { IConnection } from "../interfaces/IConnection.ts";

/** The attributes of a connection with its id: everything a caller decides on. */
const connectionSchema: z.ZodType<Omit<IConnection, "serverId">> = z.object({
  id: z.string(),
  serverName: z.string(),
  status: z.enum(["active", "broken"]),
  connectedAt: timestampSchema,
  lastUsedAt: timestampSchema.nullable(),
  scopes: z.array(z.string()).nullable(),
});

/**
 * The connection of a `connections` resource object, with the id of its
 * server. Every attribute a caller decides on is checked; anything else is
 * a malformed answer of `operation`.
 *
 * @param value - The resource object as the gateway answered it.
 * @param operation - The operation that read it, for the error.
 * @returns The connection, or `internal` (`502`) for a malformed answer.
 */
export function toConnection(value: unknown, operation: string): IResult<IConnection, IApiError> {
  const relationships = relationshipsOf(value);
  const connection = jsonApi.toResource(value, { operation, type: "connections", schema: connectionSchema });
  if (!connection.isOk) return connection;
  const serverId = relatedId(relationships["server"], "servers");
  if (typeof serverId !== "string") return err(jsonApi.malformedAnswer(operation));
  return ok({ ...connection.value, serverId });
}

import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { jsonApi } from "./jsonApi.ts";
import { relatedId } from "./relatedId.ts";
import { relationshipsOf } from "./relationshipsOf.ts";
import type { IConnection } from "../interfaces/IConnection.ts";
import type { IResourceAttributes } from "../interfaces/IResourceAttributes.ts";

/** Statuses of a connection the client knows. */
const STATUSES: readonly unknown[] = ["active", "broken"];

/** Whether the value is a timestamp. */
function isTimestamp(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

/** Whether the attributes of a connection hold everything a caller decides on. */
function isConnection(
  connection: IResourceAttributes,
): connection is IResourceAttributes & Omit<IConnection, "serverId"> {
  const { scopes } = connection;
  return (
    typeof connection.serverName === "string" &&
    STATUSES.includes(connection.status) &&
    isTimestamp(connection.connectedAt) &&
    (connection.lastUsedAt === null || isTimestamp(connection.lastUsedAt)) &&
    (scopes === null || (Array.isArray(scopes) && scopes.every((scope) => typeof scope === "string")))
  );
}

/**
 * The connection of a `connections` resource object, with the id of its
 * server. Every attribute a caller decides on is checked; anything else is
 * a malformed answer of `operation`.
 *
 * @param value - The resource object as the gateway answered it.
 * @param operation - The operation that read it, for the error.
 * @returns The connection, or `internal` (`502`) for a malformed answer.
 */
export function toConnection(value: unknown, operation: string): IResult<IConnection, ApiError> {
  const relationships = relationshipsOf(value);
  const connectionResource = jsonApi.toResource<IResourceAttributes>(value, {
    operation,
    type: "connections",
  });
  if (!connectionResource.isOk) return connectionResource;
  const connection = connectionResource.value;
  const serverId = relatedId(relationships["server"], "servers");
  if (!isConnection(connection) || typeof serverId !== "string") {
    return err(jsonApi.malformedAnswer(operation));
  }
  const { relationships: _relationships, ...flat } = connection;
  return ok({ ...flat, serverId });
}

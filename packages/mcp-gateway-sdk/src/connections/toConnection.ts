import { jsonApi } from "../http/jsonApi.ts";
import type { Connection } from "../interfaces/Connection.ts";

/** Statuses of a connection the client knows. */
const STATUSES: readonly unknown[] = ["active", "broken"];

/** Whether the value is a timestamp. */
function isTimestamp(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

/**
 * The connection of a `connections` resource object, with the id of its
 * server. Every attribute a caller decides on is checked; anything else is
 * a malformed answer of `operation`.
 */
export function toConnection(value: unknown, operation: string): Connection {
  const relationships = (value as { relationships?: Record<string, unknown> } | null)?.relationships ?? {};
  const connection = jsonApi.toResource<Record<string, unknown>>(value, { operation, type: "connections" });
  const server = (relationships["server"] as { data?: { type?: unknown; id?: unknown } } | undefined)?.data;
  const { scopes } = connection;
  if (
    typeof connection.serverName !== "string" ||
    !STATUSES.includes(connection.status) ||
    !isTimestamp(connection.connectedAt) ||
    !(connection.lastUsedAt === null || isTimestamp(connection.lastUsedAt)) ||
    !(scopes === null || (Array.isArray(scopes) && scopes.every((scope) => typeof scope === "string"))) ||
    server?.type !== "servers" ||
    typeof server.id !== "string"
  ) {
    throw jsonApi.malformedAnswer(operation);
  }
  const { relationships: _relationships, ...flat } = connection;
  return { ...flat, serverId: server.id } as unknown as Connection;
}

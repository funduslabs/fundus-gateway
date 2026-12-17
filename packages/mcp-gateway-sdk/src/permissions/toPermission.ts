import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { jsonApi } from "../http/jsonApi.ts";
import type { Permission } from "../interfaces/Permission.ts";

/** Accesses the client knows. */
const ACCESSES: readonly unknown[] = ["tools", "prompts", "resources", "sampling"];

/** Statuses of a grant the client knows. */
const STATUSES: readonly unknown[] = ["active", "revoking"];

/** Subject types the client knows. */
const SUBJECT_TYPES: readonly unknown[] = ["user", "service_account", "team"];

/** The id of a to-one relationship of `type`, `null` for empty data; `undefined` when malformed. */
function relatedId(relationship: unknown, type: string): string | null | undefined {
  if (typeof relationship !== "object" || relationship === null) return undefined;
  const { data } = relationship as { data?: unknown };
  if (data === null) return null;
  const { type: dataType, id } = (data ?? {}) as { type?: unknown; id?: unknown };
  return dataType === type && typeof id === "string" ? id : undefined;
}

/**
 * The grant of a `permissions` resource object, with the ids of its server
 * and tool. Every attribute a caller decides on is checked; anything else
 * is a malformed answer of `operation`.
 */
export function toPermission(value: unknown, operation: string): IResult<Permission, ApiError> {
  const relationships = (value as { relationships?: Record<string, unknown> } | null)?.relationships ?? {};
  const permissionResource = jsonApi.toResource<Record<string, unknown>>(value, {
    operation,
    type: "permissions",
  });
  if (!permissionResource.isOk) return permissionResource;
  const permission = permissionResource.value;
  const subject = permission.subject as Record<string, unknown> | null | undefined;
  const serverId = relatedId(relationships["server"], "servers");
  const toolId = relatedId(relationships["tool"], "tools");
  if (
    !ACCESSES.includes(permission.access) ||
    !STATUSES.includes(permission.status) ||
    typeof subject !== "object" ||
    subject === null ||
    !SUBJECT_TYPES.includes(subject.type) ||
    typeof subject.id !== "string" ||
    typeof subject.includeSubteams !== "boolean" ||
    typeof permission.createdAt !== "string" ||
    Number.isNaN(Date.parse(permission.createdAt)) ||
    typeof serverId !== "string" ||
    toolId === undefined
  ) {
    return err(jsonApi.malformedAnswer(operation));
  }
  const { relationships: _relationships, ...flat } = permission;
  return ok({ ...flat, serverId, toolId } as unknown as Permission);
}

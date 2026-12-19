import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { isRecord } from "./isRecord.ts";
import { jsonApi } from "./jsonApi.ts";
import { relatedId } from "./relatedId.ts";
import { relationshipsOf } from "./relationshipsOf.ts";
import type { IPermission } from "../interfaces/IPermission.ts";
import type { IResourceAttributes } from "../interfaces/IResourceAttributes.ts";

/** Accesses the client knows. */
const ACCESSES: readonly unknown[] = ["tools", "prompts", "resources", "sampling"];

/** Statuses of a grant the client knows. */
const STATUSES: readonly unknown[] = ["active", "revoking"];

/** Subject types the client knows. */
const SUBJECT_TYPES: readonly unknown[] = ["user", "service_account", "team"];

/** Whether a value is the subject of a grant: a user, service account or team. */
function isSubject(value: unknown): boolean {
  return (
    isRecord(value) &&
    SUBJECT_TYPES.includes(value["type"]) &&
    typeof value["id"] === "string" &&
    typeof value["shouldIncludeSubteams"] === "boolean"
  );
}

/** Whether the attributes of a grant hold everything a caller decides on. */
function isPermission(
  permission: IResourceAttributes,
): permission is IResourceAttributes & Omit<IPermission, "serverId" | "toolId"> {
  return (
    ACCESSES.includes(permission.access) &&
    STATUSES.includes(permission.status) &&
    isSubject(permission.subject) &&
    typeof permission.createdAt === "string" &&
    !Number.isNaN(Date.parse(permission.createdAt))
  );
}

/**
 * The grant of a `permissions` resource object, with the ids of its server
 * and tool. Every attribute a caller decides on is checked; anything else
 * is a malformed answer of `operation`.
 *
 * @param value - The resource object as the gateway answered it.
 * @param operation - The operation that read it, for the error.
 * @returns The grant, or `internal` (`502`) for a malformed answer.
 */
export function toPermission(value: unknown, operation: string): IResult<IPermission, ApiError> {
  const relationships = relationshipsOf(value);
  const permissionResource = jsonApi.toResource<IResourceAttributes>(value, {
    operation,
    type: "permissions",
  });
  if (!permissionResource.isOk) return permissionResource;
  const permission = permissionResource.value;
  const serverId = relatedId(relationships["server"], "servers");
  const toolId = relatedId(relationships["tool"], "tools");
  if (!isPermission(permission) || typeof serverId !== "string" || toolId === undefined) {
    return err(jsonApi.malformedAnswer(operation));
  }
  const { relationships: _relationships, ...flat } = permission;
  return ok({ ...flat, serverId, toolId });
}

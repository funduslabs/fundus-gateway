import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { isRecord } from "./isRecord.ts";
import { jsonApi } from "./jsonApi.ts";
import { relatedId } from "./relatedId.ts";
import { relationshipsOf } from "./relationshipsOf.ts";
import type { IKillSwitch } from "../interfaces/IKillSwitch.ts";
import type { IResourceAttributes } from "../interfaces/IResourceAttributes.ts";

/** Scopes the client knows. */
const SCOPES: readonly unknown[] = ["server", "tool", "person"];

/** Statuses of a kill switch the client knows. */
const STATUSES: readonly unknown[] = ["active", "releasing", "released"];

/** Principal types the client knows. */
const PRINCIPAL_TYPES: readonly unknown[] = ["user", "service_account"];

/** Whether a value is a user or service account reference. */
function isPrincipal(value: unknown): boolean {
  return isRecord(value) && PRINCIPAL_TYPES.includes(value["type"]) && typeof value["id"] === "string";
}

/** Whether a value is a timestamp. */
function isTimestamp(value: unknown): boolean {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

/** Whether the attributes of a kill switch hold its scope, status, person and trigger. */
function hasTrigger(killSwitch: IResourceAttributes): boolean {
  return (
    SCOPES.includes(killSwitch.scope) &&
    STATUSES.includes(killSwitch.status) &&
    (killSwitch.scope === "person") === isPrincipal(killSwitch.person) &&
    (killSwitch.scope === "person" || killSwitch.person === null) &&
    typeof killSwitch.reason === "string" &&
    isTimestamp(killSwitch.triggeredAt) &&
    isPrincipal(killSwitch.triggeredBy)
  );
}

/** Whether the attributes of a kill switch hold its release exactly when it is no longer active. */
function hasRelease(killSwitch: IResourceAttributes): boolean {
  const isReleased = killSwitch.status !== "active";
  return isReleased
    ? typeof killSwitch.releaseReason === "string" &&
        isTimestamp(killSwitch.releasedAt) &&
        isPrincipal(killSwitch.releasedBy)
    : killSwitch.releaseReason === null && killSwitch.releasedAt === null && killSwitch.releasedBy === null;
}

/** Whether the attributes of a kill switch hold everything a caller decides on, its release included. */
function isKillSwitch(
  killSwitch: IResourceAttributes,
): killSwitch is IResourceAttributes & Omit<IKillSwitch, "serverId" | "toolId"> {
  return hasTrigger(killSwitch) && hasRelease(killSwitch);
}

/**
 * The kill switch of a `kill-switches` resource object, with the ids of
 * its server and tool. Every attribute a caller decides on is checked;
 * anything else is a malformed answer of `operation`.
 *
 * @param value - The resource object as the gateway answered it.
 * @param operation - The operation that read it, for the error.
 * @returns The kill switch, or `internal` (`502`) for a malformed answer.
 */
export function toKillSwitch(value: unknown, operation: string): IResult<IKillSwitch, ApiError> {
  const relationships = relationshipsOf(value);
  const killSwitchResource = jsonApi.toResource<IResourceAttributes>(value, {
    operation,
    type: "kill-switches",
  });
  if (!killSwitchResource.isOk) return killSwitchResource;
  const killSwitch = killSwitchResource.value;
  const serverId = relatedId(relationships["server"], "servers");
  const toolId = relatedId(relationships["tool"], "tools");
  if (
    !isKillSwitch(killSwitch) ||
    serverId === undefined ||
    toolId === undefined ||
    (killSwitch.scope === "person") !== (serverId === null) ||
    (killSwitch.scope === "tool") !== (toolId !== null)
  ) {
    return err(jsonApi.malformedAnswer(operation));
  }
  const { relationships: _relationships, ...flat } = killSwitch;
  return ok({ ...flat, serverId, toolId });
}

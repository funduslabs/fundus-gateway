import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { jsonApi } from "../http/jsonApi.ts";
import type { KillSwitch } from "../interfaces/KillSwitch.ts";

/** Scopes the client knows. */
const SCOPES: readonly unknown[] = ["server", "tool", "person"];

/** Statuses of a kill switch the client knows. */
const STATUSES: readonly unknown[] = ["active", "releasing", "released"];

/** Principal types the client knows. */
const PRINCIPAL_TYPES: readonly unknown[] = ["user", "service_account"];

/** The id of a to-one relationship of `type`, `null` for empty data; `undefined` when malformed. */
function relatedId(relationship: unknown, type: string): string | null | undefined {
  if (typeof relationship !== "object" || relationship === null) return undefined;
  const { data } = relationship as { data?: unknown };
  if (data === null) return null;
  const { type: dataType, id } = (data ?? {}) as { type?: unknown; id?: unknown };
  return dataType === type && typeof id === "string" ? id : undefined;
}

/** Whether a value is a user or service account reference. */
function isPrincipal(value: unknown): boolean {
  if (typeof value !== "object" || value === null) return false;
  const { type, id } = value as { type?: unknown; id?: unknown };
  return PRINCIPAL_TYPES.includes(type) && typeof id === "string";
}

/** Whether a value is a timestamp. */
function isTimestamp(value: unknown): boolean {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

/**
 * The kill switch of a `kill-switches` resource object, with the ids of
 * its server and tool. Every attribute a caller decides on is checked;
 * anything else is a malformed answer of `operation`.
 */
export function toKillSwitch(value: unknown, operation: string): IResult<KillSwitch, ApiError> {
  const relationships = (value as { relationships?: Record<string, unknown> } | null)?.relationships ?? {};
  const killSwitchResource = jsonApi.toResource<Record<string, unknown>>(value, {
    operation,
    type: "kill-switches",
  });
  if (!killSwitchResource.isOk) return killSwitchResource;
  const killSwitch = killSwitchResource.value;
  const serverId = relatedId(relationships["server"], "servers");
  const toolId = relatedId(relationships["tool"], "tools");
  const released = killSwitch.status !== "active";
  if (
    !SCOPES.includes(killSwitch.scope) ||
    !STATUSES.includes(killSwitch.status) ||
    (killSwitch.scope === "person") !== isPrincipal(killSwitch.person) ||
    (killSwitch.scope !== "person" && killSwitch.person !== null) ||
    typeof killSwitch.reason !== "string" ||
    !isTimestamp(killSwitch.triggeredAt) ||
    !isPrincipal(killSwitch.triggeredBy) ||
    (released
      ? typeof killSwitch.releaseReason !== "string" ||
        !isTimestamp(killSwitch.releasedAt) ||
        !isPrincipal(killSwitch.releasedBy)
      : killSwitch.releaseReason !== null ||
        killSwitch.releasedAt !== null ||
        killSwitch.releasedBy !== null) ||
    serverId === undefined ||
    toolId === undefined ||
    (killSwitch.scope === "person") !== (serverId === null) ||
    (killSwitch.scope === "tool") !== (toolId !== null)
  ) {
    return err(jsonApi.malformedAnswer(operation));
  }
  const { relationships: _relationships, ...flat } = killSwitch;
  return ok({ ...flat, serverId, toolId } as unknown as KillSwitch);
}

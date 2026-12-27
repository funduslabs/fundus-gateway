import type { IApiError } from "@fundusstack/platform-sdk/api";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { z } from "zod";
import { jsonApi } from "./jsonApi.ts";
import { relatedId } from "./relatedId.ts";
import { relationshipsOf } from "./relationshipsOf.ts";
import { principalSchema } from "../schemas/principalSchema.ts";
import { timestampSchema } from "../schemas/timestampSchema.ts";
import type { IKillSwitch } from "../interfaces/IKillSwitch.ts";

/**
 * The attributes of a kill switch with its id: its scope, status, person
 * and trigger, and its release exactly when it is no longer active.
 */
const killSwitchSchema: z.ZodType<Omit<IKillSwitch, "serverId" | "toolId">> = z
  .object({
    id: z.string(),
    scope: z.enum(["server", "tool", "person"]),
    person: principalSchema.nullable(),
    reason: z.string(),
    status: z.enum(["active", "releasing", "released"]),
    triggeredAt: timestampSchema,
    triggeredBy: principalSchema,
    releaseReason: z.string().nullable(),
    releasedAt: timestampSchema.nullable(),
    releasedBy: principalSchema.nullable(),
  })
  // A person's kill switch names the person; any other names none.
  .refine((killSwitch) => (killSwitch.scope === "person") === (killSwitch.person !== null))
  // An active kill switch has no release; one that is releasing or released has all of it.
  .refine((killSwitch) =>
    [killSwitch.releaseReason, killSwitch.releasedAt, killSwitch.releasedBy].every(
      (release) => (release === null) === (killSwitch.status === "active"),
    ),
  );

/**
 * The kill switch of a `kill-switches` resource object, with the ids of
 * its server and tool. Every attribute a caller decides on is checked;
 * anything else is a malformed answer of `operation`.
 *
 * @param value - The resource object as the gateway answered it.
 * @param operation - The operation that read it, for the error.
 * @returns The kill switch, or `internal` (`502`) for a malformed answer.
 */
export function toKillSwitch(value: unknown, operation: string): IResult<IKillSwitch, IApiError> {
  const relationships = relationshipsOf(value);
  const killSwitch = jsonApi.toResource(value, {
    operation,
    type: "kill-switches",
    schema: killSwitchSchema,
  });
  if (!killSwitch.isOk) return killSwitch;
  const { scope } = killSwitch.value;
  const serverId = relatedId(relationships["server"], "servers");
  const toolId = relatedId(relationships["tool"], "tools");
  if (
    serverId === undefined ||
    toolId === undefined ||
    (scope === "person") !== (serverId === null) ||
    (scope === "tool") !== (toolId !== null)
  ) {
    return err(jsonApi.malformedAnswer(operation));
  }
  return ok({ ...killSwitch.value, serverId, toolId });
}

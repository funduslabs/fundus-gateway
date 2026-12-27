import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import {
  createResourceResult,
  type IOperationResult,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import type { z } from "zod";
import { isSubjectInTenant } from "../../../services/isSubjectInTenant.ts";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { isForeignKeyViolation } from "../../../repositories/isForeignKeyViolation.ts";
import { isUniqueViolation } from "../../../repositories/isUniqueViolation.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { IKillSwitchRow } from "../../../interfaces/IKillSwitchRow.ts";
import type { IKillSwitchTarget } from "../interfaces/IKillSwitchTarget.ts";
import { applyRelationshipsInEffect } from "../../../services/applyRelationshipsInEffect.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import { requireProvisionedGateway } from "../../../services/requireProvisionedGateway.ts";
import { killSwitchExists } from "../errors/killSwitchExists.ts";
import { killSwitchEventDataOf } from "./killSwitchEventDataOf.ts";
import { killSwitchResourceOf } from "./killSwitchResourceOf.ts";
import { personNotFound } from "../errors/personNotFound.ts";
import { insertKillSwitch } from "../repositories/insertKillSwitch.ts";
import type { killSwitchesCreateDocumentSchema } from "../schemas/killSwitchesCreateDocumentSchema.ts";
import { canReadKillSwitches } from "./canReadKillSwitches.ts";
import { mayStop } from "./mayStop.ts";
import { queueKillSwitchWrite } from "./queueKillSwitchWrite.ts";
import { resolveKillSwitchTarget } from "./resolveKillSwitchTarget.ts";
import { createUuidV7 } from "../../../services/createUuidV7.ts";

/** What a `404` of a trigger says is missing, by scope. */
const MISSING = { server: "The server", tool: "The tool", person: "The person" } as const;

/**
 * The checks before a person is resolved: who may not stop anyone learns
 * nothing, not even whether the gateway is provisioned; a person is
 * stopped on the gateway object, which exists only once the gateway is provisioned.
 *
 * @param context - The request context of the caller.
 * @param missing - The `404` of the person.
 * @returns Nothing, or the `404`, `409` `gateway_not_provisioned` or other error.
 */
async function requirePersonStoppable(
  context: IRequestContext,
  missing: IRequestError,
): Promise<IResult<void, IRequestError>> {
  const readable = await canReadKillSwitches(context);
  if (!readable.isOk) return readable;
  if (!readable.value) return err(missing);
  const provisioned = await withTenantTransaction(context, requireProvisionedGateway);
  if (!provisioned.isOk) return provisioned;
  return ok(undefined);
}

/**
 * The target the caller may stop: `404` when it is missing, of another
 * tenant or not stoppable by the caller, `422` `subject_not_found` for a
 * person not of the tenant.
 *
 * @param context - The request context of the caller.
 * @param data - The request document's data.
 * @param missing - The `404` of the target.
 * @returns The target, or the error.
 */
async function stoppableTargetOf(
  context: IRequestContext,
  data: z.output<typeof killSwitchesCreateDocumentSchema>["data"],
  missing: IRequestError,
): Promise<IResult<IKillSwitchTarget, IRequestError>> {
  const resolved = await resolveKillSwitchTarget(context, data);
  if (!resolved.isOk) return resolved;
  const target = resolved.value;
  if (target === undefined) return err(missing);
  const stoppable = await mayStop(context, { serverId: target.scope === "person" ? null : target.serverId });
  if (!stoppable.isOk) return stoppable;
  if (!stoppable.value) return err(missing);
  if (target.scope !== "person") return ok(target);
  const inTenant = await isSubjectInTenant(context, target.person);
  if (!inTenant.isOk) return inTenant;
  if (!inTenant.value) return err(personNotFound());
  return ok(target);
}

/**
 * Writes the kill switch, emits `mcp-gateway.kill_switch.triggered` and queues the `blocked` relationships.
 *
 * @param context - The request context of the caller.
 * @param input - The target and the reason.
 * @returns The new row and the queued messages, or the error of the transaction.
 */
async function trigger(
  context: IRequestContext,
  input: { readonly target: IKillSwitchTarget; readonly reason: string },
): Promise<IResult<{ readonly row: IKillSwitchRow; readonly messageIds: string[] }, IRequestError>> {
  const { target } = input;
  const { caller } = context;
  return withTenantTransaction(context, async (transaction) => {
    const rowWritten = await insertKillSwitch(transaction, {
      id: createUuidV7(),
      scope: target.scope,
      serverId: target.scope === "person" ? null : target.serverId,
      toolId: target.scope === "tool" ? target.toolId : null,
      personType: target.scope === "person" ? target.person.type : null,
      personId: target.scope === "person" ? target.person.id : null,
      reason: input.reason,
      triggeredByType: caller.principal.type,
      triggeredById: caller.principal.id,
    });
    if (!rowWritten.isOk) return rowWritten;
    const row = rowWritten.value;
    const outbox = outboxTransactionOf(transaction);
    const emitted = await gatewayOutbox.emitEvent(outbox, {
      type: "mcp-gateway.kill_switch.triggered",
      actor: { type: caller.principal.type, id: caller.principal.id },
      data: killSwitchEventDataOf(row),
    });
    if (!emitted.isOk) return emitted;
    return ok({ row, messageIds: await queueKillSwitchWrite(outbox, row) });
  });
}

/**
 * `createKillSwitch`: stops a server, a tool or a person at once. Needs `mcp_gateway/server#stop` on the server (or
 * the tool's server), `mcp_gateway/gateway#stop` for a person; a target
 * that is missing, of another tenant or not stoppable is `404`. A person
 * is stopped on the tenant's gateway, which must be provisioned (`409`
 * `gateway_not_provisioned`), and must belong to the tenant (`422`
 * `subject_not_found`); a target is
 * stopped by one kill switch at a time (`409` `kill_switch_exists`). In
 * one tenant transaction the kill switch, `mcp-gateway.kill_switch.triggered`
 * and the `blocked` relationships are queued; the call path refuses a
 * stopped server's, tool's or person's calls once SpiceDB has applied that
 * exclusion, and PostgreSQL only tells such a refusal as a stop. The
 * answer comes once SpiceDB applied the relationships and their ZedToken
 * is stored (`503` otherwise), so every replica's next check denies.
 *
 * @param context - The request context of the caller triggering the kill switch.
 * @param document - The request document with the scope, the server, tool or person to stop, and the reason.
 * @returns A `201` with the new `kill-switches` resource.
 */
export async function createKillSwitch(
  context: IRequestContext,
  document: z.output<typeof killSwitchesCreateDocumentSchema>,
): Promise<IResult<IOperationResult, IRequestError>> {
  const { attributes } = document.data;
  const missing = notFoundError(MISSING[attributes.scope]);
  if (attributes.scope === "person") {
    const personStoppable = await requirePersonStoppable(context, missing);
    if (!personStoppable.isOk) return personStoppable;
  }
  const target = await stoppableTargetOf(context, document.data, missing);
  if (!target.isOk) return target;
  const triggered = await trigger(context, { target: target.value, reason: attributes.reason });
  if (!triggered.isOk) {
    if (isUniqueViolation(triggered.error.cause, "kill_switches_switch_target"))
      return err(killSwitchExists());
    // The server or tool was removed meanwhile.
    return isForeignKeyViolation(triggered.error.cause) ? err(missing) : triggered;
  }
  const applied = await applyRelationshipsInEffect(context, triggered.value.messageIds);
  if (!applied.isOk) return applied;
  return ok(createResourceResult({ status: 201, resource: killSwitchResourceOf(triggered.value.row) }));
}

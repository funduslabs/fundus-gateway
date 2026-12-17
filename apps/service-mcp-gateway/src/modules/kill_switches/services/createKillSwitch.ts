import { createResourceResult, type OperationResult } from "@fundusstack/server";
import type { z } from "zod";
import { isSubjectInTenant } from "../../../shared/access/isSubjectInTenant.ts";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { isForeignKeyViolation } from "../../../shared/database/isForeignKeyViolation.ts";
import { isUniqueViolation } from "../../../shared/database/isUniqueViolation.ts";
import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { applyRelationshipsInEffect } from "../../../shared/outbox/applyRelationshipsInEffect.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import { requireProvisionedGateway } from "../../gateway/index.ts";
import { killSwitchExists } from "../killSwitchExists.ts";
import { killSwitchEventDataOf } from "../mappers/killSwitchEventDataOf.ts";
import { killSwitchResourceOf } from "../mappers/killSwitchResourceOf.ts";
import { personNotFound } from "../personNotFound.ts";
import { insertKillSwitch } from "../repositories/insertKillSwitch.ts";
import type { killSwitchesCreateDocumentSchema } from "../schemas/killSwitchesCreateDocumentSchema.ts";
import { canReadKillSwitches } from "./canReadKillSwitches.ts";
import { mayStop } from "./mayStop.ts";
import { queueKillSwitchWrite } from "./queueKillSwitchChange.ts";
import { resolveKillSwitchTarget } from "./resolveKillSwitchTarget.ts";
import { createUuidV7 } from "../../../shared/ids/createUuidV7.ts";
import { fundusErrorOf } from "../../../shared/results/fundusErrorOf.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";

/** What a `404` of a trigger says is missing, by scope. */
const MISSING = { server: "The server", tool: "The tool", person: "The person" } as const;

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
 */
export async function createKillSwitch(
  context: RequestContext,
  document: z.output<typeof killSwitchesCreateDocumentSchema>,
): Promise<OperationResult> {
  const { attributes } = document.data;
  const missing = MISSING[attributes.scope];
  if (attributes.scope === "person") {
    // Who may not stop anyone learns nothing, not even whether the gateway is provisioned.
    if (!(await canReadKillSwitches(context))) throw fundusErrorOf(notFoundError(missing));
    // A person is stopped on the gateway object, which exists only once the gateway is provisioned.
    await withTenantTransactionThrowing(context, async (transaction) =>
      valueOf(await requireProvisionedGateway(transaction)),
    );
  }
  const target = await resolveKillSwitchTarget(context, document.data);
  const serverId = target === undefined || target.scope === "person" ? null : target.serverId;
  if (target === undefined || !(await mayStop(context, { serverId })))
    throw fundusErrorOf(notFoundError(missing));
  if (target.scope === "person" && !valueOf(await isSubjectInTenant(context, target.person))) {
    throw personNotFound();
  }
  const { caller } = context;
  const triggered = await withTenantTransactionThrowing(context, async (transaction) => {
    const row = await insertKillSwitch(transaction, {
      id: createUuidV7(),
      scope: target.scope,
      serverId,
      toolId: target.scope === "tool" ? target.toolId : null,
      personType: target.scope === "person" ? target.person.type : null,
      personId: target.scope === "person" ? target.person.id : null,
      reason: attributes.reason,
      triggeredByType: caller.principal.type,
      triggeredById: caller.principal.id,
    });
    const outbox = outboxTransactionOf(transaction);
    await gatewayOutbox.emitEvent(outbox, {
      type: "mcp-gateway.kill_switch.triggered",
      actor: { type: caller.principal.type, id: caller.principal.id },
      data: killSwitchEventDataOf(row),
    });
    return { row, messageIds: await queueKillSwitchWrite(outbox, row) };
  }).catch((error: unknown) => {
    if (isUniqueViolation(error, "kill_switches_switch_target")) throw killSwitchExists();
    // The server or tool was removed meanwhile.
    throw isForeignKeyViolation(error) ? fundusErrorOf(notFoundError(missing)) : error;
  });
  valueOf(await applyRelationshipsInEffect(context, triggered.messageIds));
  return createResourceResult({ status: 201, resource: killSwitchResourceOf(triggered.row) });
}

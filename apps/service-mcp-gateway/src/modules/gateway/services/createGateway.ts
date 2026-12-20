import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import { SCHEMA_TYPES } from "@fundusstack/mcp-gateway-authz";
import { err, type IResult, ok } from "@fundusstack/core";
import { createResourceResult, type IOperationResult, type IRequestError } from "@fundusstack/server";
import { requireTenantPermission } from "../../../services/requireTenantPermission.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import { gatewayExists } from "../errors/gatewayExists.ts";
import { isUniqueViolation } from "../../../repositories/isUniqueViolation.ts";
import { gatewayResourceOf } from "./gatewayResourceOf.ts";
import { insertGateway } from "../repositories/insertGateway.ts";

/**
 * `createGateway`: creates the gateway of the caller's tenant with its
 * SpiceDB object `mcp_gateway/gateway:<tenantId>#tenant@tenant:<tenantId>`,
 * which servers point to and the person kill switch is set on. Needs `mcp-gateway.manage_servers`. In one tenant transaction it
 * queues `mcp-gateway.gateway.provisioned` and the relationship write in
 * the outbox and inserts the row last: a gateway that exists already fails
 * the insert, and the rollback takes the queued messages with it (`409`).
 * After the commit it applies the relationship write right away, so the
 * next request is authorised with it; what fails stays for the dispatcher.
 *
 * @param context - The request, with the caller whose tenant gets the gateway.
 * @returns The `201` result with the gateway's resource, or the `403`, `409` or transaction error.
 */
export async function createGateway(
  context: IRequestContext,
): Promise<IResult<IOperationResult, IRequestError>> {
  const permitted = await requireTenantPermission(context, PERMISSIONS.manageServers);
  if (!permitted.isOk) return permitted;
  const { caller } = context;
  const gateway = `${SCHEMA_TYPES.gateway}:${caller.tenantId}`;
  const provisioned = await withTenantTransaction(context, async (transaction) => {
    const outbox = outboxTransactionOf(transaction);
    const emitted = await gatewayOutbox.emitEvent(outbox, {
      type: "mcp-gateway.gateway.provisioned",
      actor: { type: caller.principal.type, id: caller.principal.id },
      data: {},
    });
    if (!emitted.isOk) return emitted;
    const messageId = await gatewayOutbox.enqueueRelationshipWrite(outbox, {
      updates: [
        {
          operation: "touch",
          relationship: { resource: gateway, relation: "tenant", subject: `tenant:${caller.tenantId}` },
        },
      ],
      resource: gateway,
    });
    const row = await insertGateway(transaction);
    return row.isOk ? ok({ row: row.value, messageId }) : row;
  });
  if (!provisioned.isOk) {
    return isUniqueViolation(provisioned.error.cause) ? err(gatewayExists()) : provisioned;
  }
  const { isApplied } = await context.outboxDispatcher.applyQueuedRelationships({
    tenantId: caller.tenantId,
    messageIds: provisioned.value.messageId === undefined ? [] : [provisioned.value.messageId],
  });
  if (!isApplied) context.logger.warn("gateway relationships left to the outbox dispatcher");
  return ok(createResourceResult({ status: 201, resource: gatewayResourceOf(provisioned.value.row) }));
}

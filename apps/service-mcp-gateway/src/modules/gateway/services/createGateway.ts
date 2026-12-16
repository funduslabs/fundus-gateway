import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { schemaTypes } from "@fundusstack/mcp-gateway-authz";
import { createResourceResult, type OperationResult } from "@fundusstack/server";
import { requireTenantPermission } from "../../../shared/access/requireTenantPermission.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import { gatewayExists } from "../gatewayExists.ts";
import { isUniqueViolation } from "../../../shared/database/isUniqueViolation.ts";
import { gatewayResourceOf } from "../mappers/gatewayResourceOf.ts";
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
 */
export async function createGateway(context: RequestContext): Promise<OperationResult> {
  await requireTenantPermission(context, permissions.manageServers);
  const { caller } = context;
  const gateway = `${schemaTypes.gateway}:${caller.tenantId}`;
  const provisioned = await withTenantTransaction(context, async (transaction) => {
    const outbox = outboxTransactionOf(transaction);
    await gatewayOutbox.emitEvent(outbox, {
      type: "mcp-gateway.gateway.provisioned",
      actor: { type: caller.principal.type, id: caller.principal.id },
      data: {},
    });
    const messageId = await gatewayOutbox.enqueueRelationshipWrite(outbox, {
      updates: [
        {
          operation: "touch",
          relationship: { resource: gateway, relation: "tenant", subject: `tenant:${caller.tenantId}` },
        },
      ],
      resource: gateway,
    });
    return { row: await insertGateway(transaction), messageId };
  }).catch((error: unknown) => {
    throw isUniqueViolation(error) ? gatewayExists() : error;
  });
  const { applied } = await context.outboxDispatcher.applyQueuedRelationships({
    tenantId: caller.tenantId,
    messageIds: provisioned.messageId === undefined ? [] : [provisioned.messageId],
  });
  if (!applied) context.logger.warn("gateway relationships left to the outbox dispatcher");
  return createResourceResult({ status: 201, resource: gatewayResourceOf(provisioned.row) });
}

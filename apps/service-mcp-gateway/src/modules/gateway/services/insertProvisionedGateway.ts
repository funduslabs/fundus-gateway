import { SCHEMA_TYPES } from "@fundusstack/mcp-gateway-authz";
import type { IMcpGatewayActor } from "@fundusstack/mcp-gateway-contracts";
import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import type { IProvisionedGateway } from "../interfaces/IProvisionedGateway.ts";
import { insertGateway } from "../repositories/insertGateway.ts";

/**
 * Provisions the gateway of the transaction's tenant: queues
 * `mcp-gateway.gateway.provisioned` and the relationship write of its SpiceDB
 * object `mcp_gateway/gateway:<tenantId>#tenant@tenant:<tenantId>` in the
 * outbox and inserts the row last, so a gateway that exists already fails the
 * insert with `unique_violation` and the rollback takes the queued messages
 * with it.
 *
 * @param transaction - The tenant transaction whose tenant gets the gateway.
 * @param actor - Who provisions it: the caller, or the gateway itself.
 * @returns The inserted row and the ID of the queued relationship write, or the error of the outbox or the insert.
 */
export async function insertProvisionedGateway(
  transaction: ITenantTransaction,
  actor: IMcpGatewayActor,
): Promise<IResult<IProvisionedGateway, IRequestError>> {
  const gateway = `${SCHEMA_TYPES.gateway}:${transaction.tenantId}`;
  const outbox = outboxTransactionOf(transaction);
  const emitted = await gatewayOutbox.emitEvent(outbox, {
    type: "mcp-gateway.gateway.provisioned",
    actor,
    data: {},
  });
  if (!emitted.isOk) return emitted;
  const messageId = await gatewayOutbox.enqueueRelationshipWrite(outbox, {
    updates: [
      {
        operation: "touch",
        relationship: { resource: gateway, relation: "tenant", subject: `tenant:${transaction.tenantId}` },
      },
    ],
    resource: gateway,
  });
  const row = await insertGateway(transaction);
  return row.isOk ? ok({ row: row.value, messageId }) : row;
}

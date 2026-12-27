import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import {
  createResourceResult,
  type IOperationResult,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import { requireTenantPermission } from "../../../services/requireTenantPermission.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { gatewayExists } from "../errors/gatewayExists.ts";
import { isUniqueViolation } from "../../../repositories/isUniqueViolation.ts";
import { gatewayResourceOf } from "./gatewayResourceOf.ts";
import { insertProvisionedGateway } from "./insertProvisionedGateway.ts";

/**
 * `createGateway`: creates the gateway of the caller's tenant with its
 * SpiceDB object `mcp_gateway/gateway:<tenantId>#tenant@tenant:<tenantId>`,
 * which servers point to and the person kill switch is set on. Needs `mcp-gateway.manage_servers`. It is inserted in one tenant
 * transaction (`insertProvisionedGateway`); a gateway that exists already is a `409`.
 * The gateway also provisions itself when the platform enables it for the
 * tenant (`provisionEnabledGateway`).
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
  const provisioned = await withTenantTransaction(context, (transaction) =>
    insertProvisionedGateway(transaction, { type: caller.principal.type, id: caller.principal.id }),
  );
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

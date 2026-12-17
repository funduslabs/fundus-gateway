import { objectPermissions } from "@fundusstack/mcp-gateway-authz";
import { checkIfMatch, computeEtag, type OperationResult } from "@fundusstack/server";
import { holdsObjectPermission } from "../../../shared/access/holdsObjectPermission.ts";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import { withdrawOpenApproval } from "../../approvals/index.ts";
import { serverResourceOf } from "../mappers/serverResourceOf.ts";
import { deleteServerRow } from "../repositories/deleteServerRow.ts";
import { findServer } from "../repositories/findServer.ts";
import { findServerTools } from "../repositories/findServerTools.ts";
import { applyRelationships } from "./applyRelationships.ts";
import { queueRelationshipChanges } from "./queueRelationshipChanges.ts";
import { orHttpError } from "../../../http/orHttpError.ts";
import { fundusErrorOf } from "../../../shared/results/fundusErrorOf.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";

/**
 * `deleteServer`: removes a server and its tools with `If-Match`. Needs
 * `mcp_gateway/server#manage`; a server that is missing, of another tenant
 * or not manageable by the caller is `404`. In one tenant transaction the
 * rows go, the open approval requests of it and its tools are withdrawn (decided requests stay as
 * the record of who decided), `mcp-gateway.server.removed` is emitted and every relationship
 * of its tools and of the server is queued for deletion, grants and
 * states included, so nothing of it stays in SpiceDB.
 */
export async function deleteServer(
  context: RequestContext,
  input: { readonly serverId: string; readonly ifMatch: string },
): Promise<OperationResult> {
  const { serverId } = input;
  if (!valueOf(await holdsObjectPermission(context, objectPermissions.serverManage, serverId))) {
    throw fundusErrorOf(notFoundError("The server"));
  }
  const { caller } = context;
  const messageIds = await withTenantTransactionThrowing(context, async (transaction) => {
    const current = await findServer(transaction, { serverId, lock: true });
    if (current === undefined) return undefined;
    orHttpError(
      checkIfMatch({ ifMatch: input.ifMatch, currentEtag: computeEtag(serverResourceOf(current)) }),
    );
    const tools = await findServerTools(transaction, serverId);
    await deleteServerRow(transaction, serverId);
    await withdrawOpenApproval(transaction, {
      subjectType: "servers",
      subjectId: serverId,
      actor: { type: caller.principal.type, id: caller.principal.id },
      reason: "The server was removed.",
    });
    for (const tool of tools) {
      await withdrawOpenApproval(transaction, {
        subjectType: "tools",
        subjectId: tool.id,
        actor: { type: caller.principal.type, id: caller.principal.id },
        reason: "The server was removed.",
      });
    }
    const outbox = outboxTransactionOf(transaction);
    await gatewayOutbox.emitEvent(outbox, {
      type: "mcp-gateway.server.removed",
      actor: { type: caller.principal.type, id: caller.principal.id },
      data: { serverId },
    });
    return queueRelationshipChanges(outbox, {
      tenantId: caller.tenantId,
      serverId,
      writes: [],
      removedToolIds: tools.map((tool) => tool.id),
      serverRemoved: true,
      approvalWithdrawn: false,
    });
  });
  if (messageIds === undefined) throw fundusErrorOf(notFoundError("The server"));
  await applyRelationships(context, messageIds);
  return { status: 204 };
}

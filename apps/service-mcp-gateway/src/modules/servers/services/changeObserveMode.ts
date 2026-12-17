import { objectPermissions } from "@fundusstack/mcp-gateway-authz";
import { checkIfMatch, computeEtag, createResourceResult, type OperationResult } from "@fundusstack/server";
import { holdsObjectPermission } from "../../../shared/access/holdsObjectPermission.ts";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import { serverResourceOf } from "../mappers/serverResourceOf.ts";
import { findServer } from "../repositories/findServer.ts";
import { updateServerRow } from "../repositories/updateServerRow.ts";
import { applyRelationships } from "./applyRelationships.ts";
import { observeModeUpdatesOf } from "./observeModeUpdatesOf.ts";
import { queueRelationshipChanges } from "./queueRelationshipChanges.ts";
import { orHttpError } from "../../../http/orHttpError.ts";
import { fundusErrorOf } from "../../../shared/results/fundusErrorOf.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";

/**
 * Switches a server's observe mode on (`observed: true`) or off with
 * `If-Match`, the observe-mode change of `updateServer`. Needs `mcp_gateway/server#approve`; a server that is
 * missing, of another tenant or that the caller may not approve is `404`.
 * Any status may be observed: observe mode widens only `tool#admit`, which
 * is built on `available`, so approval and every kill switch stay enforced.
 * A change writes `server#observed` for everyone in SpiceDB, or deletes
 * it, and emits `mcp-gateway.server.observe_mode_changed`. The current
 * value emits nothing and changes no version, but writes the relationships
 * again, so repeating a switch whose SpiceDB write was lost repairs it.
 */
export async function changeObserveMode(
  context: RequestContext,
  input: { readonly serverId: string; readonly ifMatch: string; readonly observed: boolean },
): Promise<OperationResult> {
  const { serverId, observed } = input;
  if (!valueOf(await holdsObjectPermission(context, objectPermissions.serverApprove, serverId))) {
    throw fundusErrorOf(notFoundError("The server"));
  }
  const { caller } = context;
  const changed = await withTenantTransactionThrowing(context, async (transaction) => {
    const current = await findServer(transaction, { serverId, lock: true });
    if (current === undefined) return undefined;
    orHttpError(
      checkIfMatch({ ifMatch: input.ifMatch, currentEtag: computeEtag(serverResourceOf(current)) }),
    );
    const unchanged = current.observed === observed;
    const row = unchanged ? current : await updateServerRow(transaction, { serverId, changes: { observed } });
    const outbox = outboxTransactionOf(transaction);
    if (!unchanged) {
      await gatewayOutbox.emitEvent(outbox, {
        type: "mcp-gateway.server.observe_mode_changed",
        actor: { type: caller.principal.type, id: caller.principal.id },
        data: { serverId, observed },
      });
    }
    const messageIds = await queueRelationshipChanges(outbox, {
      tenantId: caller.tenantId,
      serverId,
      writes: observeModeUpdatesOf({ tenantId: caller.tenantId, serverId, observed }),
      removedToolIds: [],
      serverRemoved: false,
      approvalWithdrawn: false,
    });
    return { row, messageIds };
  });
  if (changed === undefined) throw fundusErrorOf(notFoundError("The server"));
  await applyRelationships(context, changed.messageIds);
  return createResourceResult({ status: 200, resource: serverResourceOf(changed.row) });
}

import { objectPermissions } from "@fundusstack/mcp-gateway-authz";
import { checkIfMatch, computeEtag, type OperationResult } from "@fundusstack/server";
import { holdsObjectPermission } from "../../../shared/access/holdsObjectPermission.ts";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import { grantEventDataOf } from "../mappers/grantEventDataOf.ts";
import { permissionResourceOf } from "../mappers/permissionResourceOf.ts";
import { findGrant } from "../repositories/findGrant.ts";
import { markGrantRevoked } from "../repositories/markGrantRevoked.ts";
import { applyRelationshipsInEffect } from "../../../shared/outbox/applyRelationshipsInEffect.ts";
import { queueGrantDeletion } from "./queueGrantChange.ts";
import { orHttpError } from "../../../http/orHttpError.ts";
import { fundusErrorOf } from "../../../shared/results/fundusErrorOf.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";

/**
 * `deletePermission`: revokes a grant with `If-Match`. Needs
 * `mcp_gateway/server#manage` on its server; a grant that is missing, of
 * another tenant or on a server the caller does not manage is `404`. In
 * one tenant transaction the grant becomes `revoking`,
 * `mcp-gateway.permission.revoked` is emitted (once, the first time) and
 * the deletion of its relationship is queued; the grant is deleted when
 * SpiceDB confirmed it. The answer comes once it did (`503` otherwise, the
 * grant stays `revoking` and a repeated revocation queues the deletion
 * again), so the revoked relationship no longer counts on the next check.
 */
export async function deletePermission(
  context: RequestContext,
  input: { readonly permissionId: string; readonly ifMatch: string },
): Promise<OperationResult> {
  const { permissionId } = input;
  const grant = await withTenantTransactionThrowing(context, (transaction) =>
    findGrant(transaction, { permissionId }),
  );
  if (
    grant === undefined ||
    !valueOf(await holdsObjectPermission(context, objectPermissions.serverManage, grant.serverId))
  ) {
    throw fundusErrorOf(notFoundError("The permission"));
  }
  const { caller } = context;
  const messageIds = await withTenantTransactionThrowing(context, async (transaction) => {
    const current = await findGrant(transaction, { permissionId, lock: true });
    if (current === undefined) return undefined;
    orHttpError(
      checkIfMatch({ ifMatch: input.ifMatch, currentEtag: computeEtag(permissionResourceOf(current)) }),
    );
    const outbox = outboxTransactionOf(transaction);
    if (current.revokedAt !== null) return queueGrantDeletion(outbox, current);
    const revoked = await markGrantRevoked(transaction, permissionId);
    await gatewayOutbox.emitEvent(outbox, {
      type: "mcp-gateway.permission.revoked",
      actor: { type: caller.principal.type, id: caller.principal.id },
      data: grantEventDataOf(revoked),
    });
    return queueGrantDeletion(outbox, revoked);
  });
  if (messageIds === undefined) throw fundusErrorOf(notFoundError("The permission"));
  valueOf(await applyRelationshipsInEffect(context, messageIds));
  return { status: 204 };
}

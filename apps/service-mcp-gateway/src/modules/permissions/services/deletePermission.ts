import { err, type IResult, ok } from "@fundusstack/core";
import { objectPermissions } from "@fundusstack/mcp-gateway-authz";
import { checkIfMatch, computeEtag, type OperationResult, type RequestError } from "@fundusstack/server";
import { holdsObjectPermission } from "../../../shared/access/holdsObjectPermission.ts";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import { grantEventDataOf } from "../mappers/grantEventDataOf.ts";
import { permissionResourceOf } from "../mappers/permissionResourceOf.ts";
import { findGrant } from "../repositories/findGrant.ts";
import { markGrantRevoked } from "../repositories/markGrantRevoked.ts";
import { applyRelationshipsInEffect } from "../../../shared/outbox/applyRelationshipsInEffect.ts";
import { queueGrantDeletion } from "./queueGrantChange.ts";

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
): Promise<IResult<OperationResult, RequestError>> {
  const { permissionId } = input;
  const grant = await withTenantTransaction(context, async (transaction) =>
    ok(await findGrant(transaction, { permissionId })),
  );
  if (!grant.isOk) return grant;
  if (grant.value === undefined) return err(notFoundError("The permission"));
  const manages = await holdsObjectPermission(context, objectPermissions.serverManage, grant.value.serverId);
  if (!manages.isOk) return manages;
  if (!manages.value) return err(notFoundError("The permission"));
  const { caller } = context;
  const queued = await withTenantTransaction(context, async (transaction) => {
    const current = await findGrant(transaction, { permissionId, lock: true });
    if (current === undefined) return err(notFoundError("The permission"));
    const matches = checkIfMatch({
      ifMatch: input.ifMatch,
      currentEtag: computeEtag(permissionResourceOf(current)),
    });
    if (!matches.isOk) return matches;
    const outbox = outboxTransactionOf(transaction);
    if (current.revokedAt !== null) return ok(await queueGrantDeletion(outbox, current));
    const revokedWritten = await markGrantRevoked(transaction, permissionId);
    if (!revokedWritten.isOk) return revokedWritten;
    const revoked = revokedWritten.value;
    const emitted = await gatewayOutbox.emitEvent(outbox, {
      type: "mcp-gateway.permission.revoked",
      actor: { type: caller.principal.type, id: caller.principal.id },
      data: grantEventDataOf(revoked),
    });
    if (!emitted.isOk) return emitted;
    return ok(await queueGrantDeletion(outbox, revoked));
  });
  if (!queued.isOk) return queued;
  const applied = await applyRelationshipsInEffect(context, queued.value);
  if (!applied.isOk) return applied;
  return ok({ status: 204 });
}

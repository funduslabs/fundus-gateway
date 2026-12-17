import { type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { gatewayActor } from "../../../shared/gatewayActor.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import { grantEventDataOf } from "../mappers/grantEventDataOf.ts";
import { findGrantsOfSubject } from "../repositories/findGrantsOfSubject.ts";
import { markGrantRevoked } from "../repositories/markGrantRevoked.ts";
import { queueGrantDeletion } from "./queueGrantChange.ts";

/**
 * Revokes every grant to a user the platform deleted (`user.deleted`), inside the caller's tenant transaction, as the gateway: each
 * grant becomes `revoking` with `mcp-gateway.permission.revoked`, and the
 * deletion of its relationship is queued, after which the grant is
 * deleted. A grant already revoking is queued again without a second
 * event. Returns how many grants were revoked now and the outbox message
 * ids to apply after the commit.
 */
export async function revokeGrantsOfPerson(
  transaction: TenantTransaction,
  input: { readonly userId: string },
): Promise<IResult<{ readonly count: number; readonly messageIds: readonly string[] }, RequestError>> {
  const grants = await findGrantsOfSubject(transaction, { subjectType: "user", subjectId: input.userId });
  const outbox = outboxTransactionOf(transaction);
  const messageIds: string[] = [];
  let count = 0;
  for (const grant of grants) {
    if (grant.revokedAt !== null) {
      messageIds.push(...(await queueGrantDeletion(outbox, grant)));
      continue;
    }
    const revokedWritten = await markGrantRevoked(transaction, grant.id);
    if (!revokedWritten.isOk) return revokedWritten;
    const revoked = revokedWritten.value;
    const emitted = await gatewayOutbox.emitEvent(outbox, {
      type: "mcp-gateway.permission.revoked",
      actor: gatewayActor,
      data: grantEventDataOf(revoked),
    });
    if (!emitted.isOk) return emitted;
    messageIds.push(...(await queueGrantDeletion(outbox, revoked)));
    count += 1;
  }
  return ok({ count, messageIds });
}

import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { GATEWAY_ACTOR } from "../../../constants/GATEWAY_ACTOR.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import { grantEventDataOf } from "./grantEventDataOf.ts";
import { findGrantsOfSubject } from "../repositories/findGrantsOfSubject.ts";
import { markGrantRevoked } from "../repositories/markGrantRevoked.ts";
import { queueGrantDeletion } from "./queueGrantDeletion.ts";

/**
 * Revokes every grant to a user the platform deleted (`user.deleted`), inside the caller's tenant transaction, as the gateway: each
 * grant becomes `revoking` with `mcp-gateway.permission.revoked`, and the
 * deletion of its relationship is queued, after which the grant is
 * deleted. A grant already revoking is queued again without a second
 * event. Returns how many grants were revoked now and the outbox message
 * ids to apply after the commit.
 *
 * @param transaction - The caller's tenant transaction.
 * @param input - The ID of the deleted user.
 * @returns The number of grants revoked now and the outbox message IDs, or the error of a failed write or event.
 */
export async function revokeGrantsOfPerson(
  transaction: ITenantTransaction,
  input: { readonly userId: string },
): Promise<IResult<{ readonly count: number; readonly messageIds: readonly string[] }, IRequestError>> {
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
      actor: GATEWAY_ACTOR,
      data: grantEventDataOf(revoked),
    });
    if (!emitted.isOk) return emitted;
    messageIds.push(...(await queueGrantDeletion(outbox, revoked)));
    count += 1;
  }
  return ok({ count, messageIds });
}

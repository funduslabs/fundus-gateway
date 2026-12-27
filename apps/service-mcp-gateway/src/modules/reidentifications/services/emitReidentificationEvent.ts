import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IMcpGatewayActor } from "@fundusstack/mcp-gateway-contracts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import type { IReidentificationRow } from "../interfaces/IReidentificationRow.ts";
import { reidentificationCloseReasonSchema } from "../schemas/reidentificationCloseReasonSchema.ts";

/**
 * Queues the event of a re-identification's state change in the caller's
 * transaction: ids only, never the pseudonym, the cited
 * records, the reason or a comment; `closed` adds its reason.
 *
 * @param transaction - The tenant transaction whose outbox takes the event.
 * @param input - The change, the re-identification's row after it, and the actor who made it.
 * @returns Success, or the error of an event that was not emitted.
 */
export async function emitReidentificationEvent(
  transaction: ITenantTransaction,
  input: {
    readonly change: "requested" | "approved" | "rejected" | "closed";
    readonly row: IReidentificationRow;
    readonly actor: IMcpGatewayActor;
  },
): Promise<IResult<void, IRequestError>> {
  const { change, row, actor } = input;
  const ids = { reidentificationId: row.id, approvalId: row.approvalId };
  const emitted = await gatewayOutbox.emitEvent(outboxTransactionOf(transaction), {
    type: `mcp-gateway.reidentification.${change}`,
    actor,
    data:
      change === "closed"
        ? // A closed row has a close reason (check constraint `reidentifications_request_close_reason`).
          { ...ids, reason: reidentificationCloseReasonSchema.parse(row.closeReason) }
        : ids,
  });
  if (!emitted.isOk) return emitted;
  return ok(undefined);
}

import type { Actor } from "@funduslabs/core";
import { eventPrefix } from "@funduslabs/mcp-gateway-contracts";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import type { ReidentificationRow } from "../interfaces/ReidentificationRow.ts";
import type { reidentificationCloseReasons } from "../reidentificationConstants.ts";

/**
 * Queues the event of a re-identification's state change in the caller's
 * transaction (ADR 0003 §3.6): ids only, never the pseudonym, the cited
 * records, the reason or a comment; `closed` adds its reason.
 */
export async function emitReidentificationEvent(
  transaction: TenantTransaction,
  input: {
    readonly change: "requested" | "approved" | "rejected" | "closed";
    readonly row: ReidentificationRow;
    readonly actor: Actor;
  },
): Promise<void> {
  const { change, row, actor } = input;
  const ids = { reidentificationId: row.id, approvalId: row.approvalId };
  await gatewayOutbox.emitEvent(outboxTransactionOf(transaction), {
    type: `${eventPrefix}.reidentification_${change}`,
    actor: { type: actor.type, id: actor.id },
    data:
      change === "closed"
        ? { ...ids, reason: row.closeReason as (typeof reidentificationCloseReasons)[number] }
        : ids,
  });
}

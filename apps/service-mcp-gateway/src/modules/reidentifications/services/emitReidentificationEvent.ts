import { type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { IMcpGatewayActor } from "@fundusstack/mcp-gateway-contracts";
import type { TenantTransaction } from "../../../interfaces/TenantTransaction.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import type { ReidentificationRow } from "../interfaces/ReidentificationRow.ts";
import type { reidentificationCloseReasons } from "../constants/reidentificationCloseReasons.ts";

/**
 * Queues the event of a re-identification's state change in the caller's
 * transaction: ids only, never the pseudonym, the cited
 * records, the reason or a comment; `closed` adds its reason.
 */
export async function emitReidentificationEvent(
  transaction: TenantTransaction,
  input: {
    readonly change: "requested" | "approved" | "rejected" | "closed";
    readonly row: ReidentificationRow;
    readonly actor: IMcpGatewayActor;
  },
): Promise<IResult<void, RequestError>> {
  const { change, row, actor } = input;
  const ids = { reidentificationId: row.id, approvalId: row.approvalId };
  const emitted = await gatewayOutbox.emitEvent(outboxTransactionOf(transaction), {
    type: `mcp-gateway.reidentification.${change}`,
    actor,
    data:
      change === "closed"
        ? { ...ids, reason: row.closeReason as (typeof reidentificationCloseReasons)[number] }
        : ids,
  });
  if (!emitted.isOk) return emitted;
  return ok(undefined);
}

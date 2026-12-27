import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRelationshipUpdate } from "@fundusstack/platform-sdk";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import { creationUpdatesOf } from "../../../services/creationUpdatesOf.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { queueRelationshipChanges } from "../../../services/queueRelationshipChanges.ts";
import type { IToolSnapshotChanges } from "../interfaces/IToolSnapshotChanges.ts";
import { approvalUpdatesOf } from "./approvalUpdatesOf.ts";

/**
 * Emits `mcp-gateway.server.updated` and queues the relationship changes: the new tools' objects, the withdrawn
 * approval of the tools listed again and of the server, and the removal of the tools no longer listed.
 *
 * @param transaction - The tenant transaction that holds the server locked.
 * @param context - The request, with the caller who is the event's actor.
 * @param input - The server's ID, the changed attributes and how the tools followed a new URL (undefined without one).
 * @returns The IDs of the queued relationship messages, or the error of the event.
 */
export async function announceServerUpdate(
  transaction: ITenantTransaction,
  context: IRequestContext,
  input: {
    readonly serverId: string;
    readonly changedFields: readonly string[];
    readonly snapshot: IToolSnapshotChanges | undefined;
  },
): Promise<IResult<string[], IRequestError>> {
  const { serverId, snapshot } = input;
  const { caller } = context;
  const outbox = outboxTransactionOf(transaction);
  const emitted = await gatewayOutbox.emitEvent(outbox, {
    type: "mcp-gateway.server.updated",
    actor: { type: caller.principal.type, id: caller.principal.id },
    data: { serverId, changedFields: [...input.changedFields] },
  });
  if (!emitted.isOk) return emitted;
  return ok(
    await queueRelationshipChanges(outbox, {
      tenantId: caller.tenantId,
      serverId,
      writes: toolWritesOf(caller.tenantId, serverId, snapshot),
      removedToolIds: toolIdsOf(snapshot?.removed),
      isServerRemoved: false,
      isApprovalWithdrawn: snapshot !== undefined,
    }),
  );
}

/**
 * The IDs of tools.
 *
 * @param tools - The tools; undefined without a new URL.
 * @returns Their IDs, none without tools.
 */
function toolIdsOf(tools: readonly { readonly id: string }[] | undefined): string[] {
  return tools?.map((tool) => tool.id) ?? [];
}

/**
 * The relationship writes of the tools of a new URL: the new tools' objects and the withdrawn approval of the tools
 * listed again, whose definition is new; its approval goes with the server's.
 *
 * @param tenantId - The server's tenant.
 * @param serverId - The server's ID.
 * @param snapshot - How the tools followed the new list; undefined without a new URL.
 * @returns The writes.
 */
function toolWritesOf(
  tenantId: string,
  serverId: string,
  snapshot: IToolSnapshotChanges | undefined,
): IRelationshipUpdate[] {
  return [
    ...creationUpdatesOf({
      tenantId,
      serverId,
      shouldCreateServer: false,
      toolIds: toolIdsOf(snapshot?.added),
    }),
    ...approvalUpdatesOf({ tenantId, toolIds: toolIdsOf(snapshot?.kept), shouldWithdraw: true }),
  ];
}

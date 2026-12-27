import type { IOutboxTransaction } from "@fundusstack/server-sdk/events";
import { SCHEMA_TYPES } from "@fundusstack/mcp-gateway-authz";
import type { IRelationshipUpdate } from "@fundusstack/platform-sdk";
import { gatewayOutbox } from "./gatewayOutbox.ts";

/** Updates per relationship write, below the platform's 1000 per batch. */
const BATCH_SIZE = 500;

/**
 * Queues the relationship changes of a server's state change in its
 * transaction's outbox, in order, and returns the message
 * ids for `applyQueuedRelationships`: the writes and a withdrawn approval
 * (with the server, which stores their ZedToken and passes it to the
 * tenant's gateway), then the deletion of every relationship of each
 * removed tool and, for a removed server, of the server; those store their
 * ZedToken with the tenant's gateway only, since their objects are gone.
 *
 * @param outbox - The outbox of the state change's transaction.
 * @param input - The tenant and server IDs, the writes, the removed tools, and whether server or approval went.
 * @returns The IDs of the queued messages in the order they were queued.
 */
export async function queueRelationshipChanges(
  outbox: IOutboxTransaction,
  input: {
    readonly tenantId: string;
    readonly serverId: string;
    readonly writes: readonly IRelationshipUpdate[];
    readonly removedToolIds: readonly string[];
    readonly isServerRemoved: boolean;
    readonly isApprovalWithdrawn: boolean;
  },
): Promise<string[]> {
  const ids: string[] = [];
  const gateway = `${SCHEMA_TYPES.gateway}:${input.tenantId}`;
  const server = `${SCHEMA_TYPES.server}:${input.serverId}`;
  const remove = async (filter: Record<string, string>): Promise<void> => {
    ids.push(await gatewayOutbox.enqueueRelationshipDelete(outbox, { filter, resource: gateway }));
  };
  for (let start = 0; start < input.writes.length; start += BATCH_SIZE) {
    const id = await gatewayOutbox.enqueueRelationshipWrite(outbox, {
      updates: input.writes.slice(start, start + BATCH_SIZE),
      resource: server,
    });
    if (id !== undefined) ids.push(id);
  }
  if (input.isApprovalWithdrawn) {
    ids.push(
      await gatewayOutbox.enqueueRelationshipDelete(outbox, {
        filter: { resourceType: SCHEMA_TYPES.server, resourceId: input.serverId, relation: "approved" },
        resource: server,
      }),
    );
  }
  for (const toolId of input.removedToolIds) {
    await remove({ resourceType: SCHEMA_TYPES.tool, resourceId: toolId });
  }
  if (input.isServerRemoved) await remove({ resourceType: SCHEMA_TYPES.server, resourceId: input.serverId });
  return ids;
}

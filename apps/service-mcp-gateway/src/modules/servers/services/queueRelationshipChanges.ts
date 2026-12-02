import type { OutboxTransaction } from "@funduslabs/events-server";
import { schemaTypes } from "@funduslabs/mcp-gateway-contracts";
import type { RelationshipUpdate } from "@funduslabs/platform-sdk";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";

/** Updates per relationship write, below the platform's 1000 per batch. */
const BATCH_SIZE = 500;

/**
 * Queues the relationship changes of a server's state change in its
 * transaction's outbox, in order (ADR 0001 §8), and returns the message
 * ids for `applyQueuedRelationships`: the writes and a withdrawn approval
 * of the server and of the tools in `toolApprovalsWithdrawn` (with the
 * server, which stores their ZedToken and passes it to the tenant's
 * gateway), then the deletion of every relationship of each
 * removed tool and, for a removed server, of the server; those store their
 * ZedToken with the tenant's gateway only, since their objects are gone.
 */
export async function queueRelationshipChanges(
  outbox: OutboxTransaction,
  input: {
    readonly tenantId: string;
    readonly serverId: string;
    readonly writes: readonly RelationshipUpdate[];
    readonly removedToolIds: readonly string[];
    readonly serverRemoved: boolean;
    readonly approvalWithdrawn: boolean;
    readonly toolApprovalsWithdrawn?: readonly string[];
  },
): Promise<string[]> {
  const ids: string[] = [];
  const gateway = `${schemaTypes.gateway}:${input.tenantId}`;
  const server = `${schemaTypes.server}:${input.serverId}`;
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
  const withdraw = async (resourceType: string, resourceId: string): Promise<void> => {
    ids.push(
      await gatewayOutbox.enqueueRelationshipDelete(outbox, {
        filter: { resourceType, resourceId, relation: "approved" },
        resource: server,
      }),
    );
  };
  if (input.approvalWithdrawn) await withdraw(schemaTypes.server, input.serverId);
  for (const toolId of input.toolApprovalsWithdrawn ?? []) await withdraw(schemaTypes.tool, toolId);
  for (const toolId of input.removedToolIds) {
    await remove({ resourceType: schemaTypes.tool, resourceId: toolId });
  }
  if (input.serverRemoved) await remove({ resourceType: schemaTypes.server, resourceId: input.serverId });
  return ids;
}

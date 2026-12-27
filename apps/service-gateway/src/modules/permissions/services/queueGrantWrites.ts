import type { IOutboxTransaction } from "@fundusstack/server-sdk/events";
import { SCHEMA_TYPES } from "../../../constants/SCHEMA_TYPES.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import type { IGrantRow } from "../../../interfaces/IGrantRow.ts";
import { grantRelationshipOf } from "./grantRelationshipOf.ts";

/** Updates per relationship write, below the platform's 1000 per batch. */
const BATCH_SIZE = 500;

/**
 * Queues the writes of grants' relationships (`touch`) of one server in
 * their transaction's outbox, at most 500 per message, and
 * returns the message ids. They are queued with the grants' server, which
 * stores the ZedToken with the server and the tenant's gateway; a tool's
 * token is its server's.
 *
 * @param outbox - The outbox of the tenant transaction that stored the grants.
 * @param grants - The new grants, all of one server; none queues nothing.
 * @returns The IDs of the queued outbox messages, to apply after the commit.
 */
export async function queueGrantWrites(
  outbox: IOutboxTransaction,
  grants: readonly IGrantRow[],
): Promise<string[]> {
  const ids: string[] = [];
  for (let start = 0; start < grants.length; start += BATCH_SIZE) {
    const batch = grants.slice(start, start + BATCH_SIZE);
    const id = await gatewayOutbox.enqueueRelationshipWrite(outbox, {
      updates: batch.map((grant) => ({ operation: "touch", relationship: grantRelationshipOf(grant) })),
      resource: `${SCHEMA_TYPES.server}:${batch[0]?.serverId ?? ""}`,
    });
    if (id !== undefined) ids.push(id);
  }
  return ids;
}

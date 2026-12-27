import type { IOutboxTransaction } from "@fundusstack/server-sdk/events";
import { GATEWAY_ACTOR } from "../../../constants/GATEWAY_ACTOR.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";

/**
 * Emits `mcp-gateway.tool.definition_changed` with the gateway as its actor.
 *
 * @param outbox - The transaction's outbox.
 * @param data - The server's and tool's IDs, the change and, for an added or changed tool, its new definition hash.
 * @returns What emitting returned; a definition check does not fail on it.
 */
export function emitDefinitionChange(
  outbox: IOutboxTransaction,
  data: {
    readonly serverId: string;
    readonly toolId: string;
    readonly change: "added" | "changed" | "removed";
    readonly definitionHash?: string;
  },
): Promise<unknown> {
  const { serverId, toolId, change, definitionHash } = data;
  return gatewayOutbox.emitEvent(outbox, {
    type: "mcp-gateway.tool.definition_changed",
    actor: GATEWAY_ACTOR,
    data: { serverId, toolId, change, ...(definitionHash === undefined ? {} : { definitionHash }) },
  });
}

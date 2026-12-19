import type { z } from "zod";
import type { IWouldBeDenialGroup } from "../interfaces/IWouldBeDenialGroup.ts";
import type { wouldBeDenialsSchema } from "../schemas/wouldBeDenialsSchema.ts";

/**
 * Turns a group of would-be denials into its `would-be-denials` resource, identified by its tool or server.
 *
 * @param group - The counted group, of a tool or of a whole server.
 * @returns The resource, whose ID is the tool's ID or, grouped by server, the server's ID.
 */
export function wouldBeDenialsResourceOf(group: IWouldBeDenialGroup): z.infer<typeof wouldBeDenialsSchema> {
  return {
    type: "would-be-denials",
    id: group.toolId ?? group.serverId,
    attributes: {
      calls: group.calls,
      people: group.people,
      toolName: group.toolName,
      firstCalledAt: group.firstCalledAt.toISOString(),
      lastCalledAt: group.lastCalledAt.toISOString(),
    },
    relationships: {
      server: { data: { type: "servers", id: group.serverId } },
      tool: { data: group.toolId === null ? null : { type: "tools", id: group.toolId } },
    },
  };
}

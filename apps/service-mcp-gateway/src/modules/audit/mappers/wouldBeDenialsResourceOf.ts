import type { z } from "zod";
import type { WouldBeDenialGroup } from "../interfaces/WouldBeDenialGroup.ts";
import type { wouldBeDenialsSchema } from "../schemas/wouldBeDenialsSchema.ts";

/** Turns a group of would-be denials into its `would-be-denials` resource, identified by its tool or server. */
export function wouldBeDenialsResourceOf(group: WouldBeDenialGroup): z.infer<typeof wouldBeDenialsSchema> {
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

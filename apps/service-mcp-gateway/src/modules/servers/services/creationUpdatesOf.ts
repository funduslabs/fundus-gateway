import { schemaTypes } from "@funduslabs/mcp-gateway-contracts";
import type { RelationshipUpdate } from "@funduslabs/platform-sdk";

/** A relationship written with `create`, which fails when it exists already. */
function create(resource: string, relation: string, subject: string): RelationshipUpdate {
  return { operation: "create", relationship: { resource, relation, subject } };
}

/**
 * The relationships that create SpiceDB objects of a server (ADR 0001 §2):
 * each object's `tenant` link and its one parent, the tenant's gateway for
 * the server and the server for its tools. They are `create`d, never
 * `touch`ed: the ids are fresh, so no earlier link can exist, and no other
 * code path writes a parent link.
 */
export function creationUpdatesOf(input: {
  readonly tenantId: string;
  readonly serverId: string;
  readonly withServer: boolean;
  readonly toolIds: readonly string[];
}): RelationshipUpdate[] {
  const tenant = `tenant:${input.tenantId}`;
  const server = `${schemaTypes.server}:${input.serverId}`;
  return [
    ...(input.withServer
      ? [
          create(server, "tenant", tenant),
          create(server, "gateway", `${schemaTypes.gateway}:${input.tenantId}`),
        ]
      : []),
    ...input.toolIds.flatMap((toolId) => {
      const tool = `${schemaTypes.tool}:${toolId}`;
      return [create(tool, "tenant", tenant), create(tool, "server", server)];
    }),
  ];
}

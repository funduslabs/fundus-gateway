import { SCHEMA_TYPES } from "@fundusstack/mcp-gateway-authz";
import type { IRelationshipUpdate } from "@fundusstack/platform-sdk";

/** A relationship written with `create`, which fails when it exists already. */
function create(resource: string, relation: string, subject: string): IRelationshipUpdate {
  return { operation: "create", relationship: { resource, relation, subject } };
}

/**
 * The relationships that create SpiceDB objects of a server:
 * each object's `tenant` link and its one parent, the tenant's gateway for
 * the server and the server for its tools. They are `create`d, never
 * `touch`ed: the ids are fresh, so no earlier link can exist, and no other
 * code path writes a parent link.
 *
 * @param input - The tenant's and the server's IDs, whether the server is new, and the IDs of its new tools.
 * @returns The `create` updates: two for a new server, two per tool.
 */
export function creationUpdatesOf(input: {
  readonly tenantId: string;
  readonly serverId: string;
  readonly shouldCreateServer: boolean;
  readonly toolIds: readonly string[];
}): IRelationshipUpdate[] {
  const tenant = `tenant:${input.tenantId}`;
  const server = `${SCHEMA_TYPES.server}:${input.serverId}`;
  return [
    ...(input.shouldCreateServer
      ? [
          create(server, "tenant", tenant),
          create(server, "gateway", `${SCHEMA_TYPES.gateway}:${input.tenantId}`),
        ]
      : []),
    ...input.toolIds.flatMap((toolId) => {
      const tool = `${SCHEMA_TYPES.tool}:${toolId}`;
      return [create(tool, "tenant", tenant), create(tool, "server", server)];
    }),
  ];
}

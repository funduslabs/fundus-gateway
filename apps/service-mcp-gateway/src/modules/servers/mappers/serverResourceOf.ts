import type { ServerResource } from "../interfaces/ServerResource.ts";
import type { ServerRow } from "../interfaces/ServerRow.ts";

/**
 * Turns a server row into its `servers` resource. The registering principal
 * and the ZedToken stay in the gateway (ADR G-0012 §6.5).
 */
export function serverResourceOf(row: ServerRow): ServerResource {
  return {
    type: "servers",
    id: row.id,
    attributes: {
      name: row.name,
      description: row.description,
      url: row.url,
      prefix: row.prefix,
      owner: { type: row.ownerType, id: row.ownerId } as ServerResource["attributes"]["owner"],
      credentialMode: row.credentialMode as ServerResource["attributes"]["credentialMode"],
      status: row.status as ServerResource["attributes"]["status"],
      observed: row.observed,
      discoveryNextStep: row.discoveryNextStep as ServerResource["attributes"]["discoveryNextStep"],
      discoveredAt: row.discoveredAt?.toISOString() ?? null,
      statusReason: row.statusReason,
      template:
        row.templateId === null || row.templateVersion === null
          ? null
          : { id: row.templateId, version: row.templateVersion },
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    },
  };
}

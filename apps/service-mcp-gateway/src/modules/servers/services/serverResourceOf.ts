import type { IServerResource } from "../interfaces/IServerResource.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";

/**
 * Turns a server row into its `servers` resource. The registering principal
 * and the ZedToken stay in the gateway.
 */
export function serverResourceOf(row: IServerRow): IServerResource {
  return {
    type: "servers",
    id: row.id,
    attributes: {
      name: row.name,
      description: row.description,
      url: row.url,
      prefix: row.prefix,
      owner: { type: row.ownerType, id: row.ownerId } as IServerResource["attributes"]["owner"],
      credentialMode: row.credentialMode as IServerResource["attributes"]["credentialMode"],
      status: row.status as IServerResource["attributes"]["status"],
      observed: row.observed,
      discoveryNextStep: row.discoveryNextStep as IServerResource["attributes"]["discoveryNextStep"],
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

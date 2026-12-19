import type { IServerResource } from "../interfaces/IServerResource.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import { serversAttributesSchema } from "../schemas/serversAttributesSchema.ts";

/**
 * Turns a server row into its `servers` resource. The registering principal
 * and the ZedToken stay in the gateway.
 *
 * @param row - The server's row.
 * @returns The resource with the server's ID and its attributes, timestamps as ISO 8601 strings.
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
      // The check constraints of `servers_server` hold the owner type and the modes, statuses and steps to these values.
      owner: row.ownerType === "user" ? { type: "user", id: row.ownerId } : { type: "team", id: row.ownerId },
      credentialMode: serversAttributesSchema.shape.credentialMode.parse(row.credentialMode),
      status: serversAttributesSchema.shape.status.parse(row.status),
      isObserved: row.isObserved,
      discoveryNextStep: serversAttributesSchema.shape.discoveryNextStep.parse(row.discoveryNextStep),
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

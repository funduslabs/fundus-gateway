import type { ServerChanges } from "../../../interfaces/ServerChanges.ts";
import type { ServerOwner } from "../../../interfaces/ServerOwner.ts";
import type { ServerRow } from "../../../interfaces/ServerRow.ts";

/**
 * The attributes of an update that differ from the server as it is, and
 * their names for `mcp-gateway.server.updated` (`changedFields`).
 */
export function requestedChangesOf(
  current: ServerRow,
  attributes: {
    readonly name?: string | undefined;
    readonly description?: string | undefined;
    readonly url?: string | undefined;
    readonly owner?: ServerOwner | undefined;
  },
): { readonly changes: ServerChanges; readonly changedFields: readonly string[] } {
  const changes: {
    name?: string;
    description?: string;
    url?: string;
    owner?: ServerOwner;
  } = {};
  if (attributes.name !== undefined && attributes.name !== current.name) changes.name = attributes.name;
  if (attributes.description !== undefined && attributes.description !== current.description) {
    changes.description = attributes.description;
  }
  if (attributes.url !== undefined && attributes.url !== current.url) changes.url = attributes.url;
  const { owner } = attributes;
  if (owner !== undefined && (owner.type !== current.ownerType || owner.id !== current.ownerId)) {
    changes.owner = owner;
  }
  return { changes, changedFields: Object.keys(changes) };
}

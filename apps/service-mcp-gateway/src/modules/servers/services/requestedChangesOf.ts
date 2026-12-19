import type { IServerChanges } from "../../../interfaces/IServerChanges.ts";
import type { IServerOwner } from "../../../interfaces/IServerOwner.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";

/**
 * The attributes of an update that differ from the server as it is, and
 * their names for `mcp-gateway.server.updated` (`changedFields`).
 *
 * @param current - The server's row as it is.
 * @param attributes - The name, description, URL and owner of the update; a missing one is not changed.
 * @returns The changed attributes and their names; both empty when nothing differs.
 */
export function requestedChangesOf(
  current: IServerRow,
  attributes: {
    readonly name?: string | undefined;
    readonly description?: string | undefined;
    readonly url?: string | undefined;
    readonly owner?: IServerOwner | undefined;
  },
): { readonly changes: IServerChanges; readonly changedFields: readonly string[] } {
  const changes: {
    name?: string;
    description?: string;
    url?: string;
    owner?: IServerOwner;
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

import type { IToolResource } from "../interfaces/IToolResource.ts";
import type { IToolRow } from "../../../interfaces/IToolRow.ts";
import { toolsSchema } from "../schemas/toolsSchema.ts";

/** A string member of a definition, `null` when it is missing or no string. */
function textOf(definition: Readonly<Record<string, unknown>>, member: string): string | null {
  const value = definition[member];
  return typeof value === "string" ? value : null;
}

/**
 * Whether a value is a JSON object: neither `null` nor an array.
 * @param value - The member of a definition.
 * @returns `true` for an object.
 */
function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** An object member of a definition, `null` when it is missing or no object. */
function objectOf(
  definition: Readonly<Record<string, unknown>>,
  member: string,
): Record<string, unknown> | null {
  const value = definition[member];
  return isObject(value) ? value : null;
}

/**
 * Turns a tool row into its `tools` resource: the listed definition's fields, the exposed name and its pin.
 *
 * @param row - The tool's row.
 * @returns The resource with the tool's attributes and its server as a relationship.
 */
export function toolResourceOf(row: IToolRow): IToolResource {
  const { definition } = row;
  return {
    type: "tools",
    id: row.id,
    attributes: {
      name: row.name,
      exposedName: row.exposedName,
      title: textOf(definition, "title"),
      description: textOf(definition, "description"),
      inputSchema: objectOf(definition, "inputSchema") ?? {},
      outputSchema: objectOf(definition, "outputSchema"),
      annotations: objectOf(definition, "annotations"),
      status: toolsSchema.shape.attributes.shape.status.parse(row.status),
      definitionHash: row.definitionHash,
      approvedDefinitionHash: row.approvedDefinitionHash,
      approvedAt: row.approvedAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    },
    relationships: { server: { data: { type: "servers", id: row.serverId } } },
  };
}

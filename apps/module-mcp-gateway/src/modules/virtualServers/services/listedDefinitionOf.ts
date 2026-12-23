import type { ITool } from "@fundusstack/mcp-gateway-sdk";

/**
 * A tool as `tools/list` of the gateway sends it to clients: under its
 * exposed name, without the members its server left out. Members the API
 * does not return, such as icons, are missing.
 * @param tool The tool, whose listed definition is the approved one.
 * @returns The definition.
 */
export function listedDefinitionOf(tool: ITool): Readonly<Record<string, unknown>> {
  const { exposedName: name, title, description, inputSchema, outputSchema, annotations } = tool;
  return Object.fromEntries(
    Object.entries({ name, title, description, inputSchema, outputSchema, annotations }).filter(
      ([, value]) => value !== null,
    ),
  );
}

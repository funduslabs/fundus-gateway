import type { ITool } from "@fundusstack/mcp-gateway-sdk";

/**
 * The definition of a tool as the server listed it: its name, description and schemas.
 * @param of The tool.
 * @returns The definition.
 */
export function definitionOf(of: ITool): Record<string, unknown> {
  return {
    name: of.name,
    description: of.description,
    inputSchema: of.inputSchema,
    ...(of.outputSchema === null ? {} : { outputSchema: of.outputSchema }),
  };
}

import type { McpServerStub } from "./interfaces/McpServerStub.ts";
import type { GatewayWorld } from "./GatewayWorld.ts";

/** The stub MCP server a scenario started under that name; fails for an unknown name. */
export function requireMcpServer(world: GatewayWorld, name: string): McpServerStub {
  const server = world.mcpServers.get(name);
  if (server === undefined) throw new Error(`No MCP server "${name}" in this scenario.`);
  return server;
}

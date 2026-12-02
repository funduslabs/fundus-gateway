import type { StubMcpServer } from "@funduslabs/mcp-gateway-upstream/testing";
import type { GatewayWorld } from "./GatewayWorld.ts";

/** The stub MCP server a scenario started under that name; fails for an unknown name. */
export function requireMcpServer(world: GatewayWorld, name: string): StubMcpServer {
  const server = world.mcpServers.get(name);
  if (server === undefined) throw new Error(`No MCP server "${name}" in this scenario.`);
  return server;
}

import type { StubTool } from "@fundusstack/mcp-gateway-upstream/testing";
import type { GatewayWorld } from "./GatewayWorld.ts";
import { requireMcpServer } from "./requireMcpServer.ts";

/** Replaces the tools of a stub MCP server of the scenario and remembers them. */
export async function setMcpServerTools(
  world: GatewayWorld,
  name: string,
  tools: readonly StubTool[],
): Promise<void> {
  await requireMcpServer(world, name).setTools(tools);
  world.mcpServerTools.set(name, tools);
}

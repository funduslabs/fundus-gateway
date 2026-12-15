import type { AuthorizationServerStub } from "./interfaces/AuthorizationServerStub.ts";
import type { StubTool } from "@fundusstack/mcp-gateway-upstream/testing";
import type { GatewayWorld } from "./GatewayWorld.ts";
import type { StubContainer } from "./interfaces/StubContainer.ts";

/**
 * Starts a stub MCP server for the scenario in the stub container and
 * remembers its URL as `{<name>}`, its port as `{<name>Port}` and its tools.
 */
export async function startMcpServer(
  world: GatewayWorld,
  name: string,
  input: Parameters<StubContainer["startMcpServer"]>[0] & {
    readonly tools?: readonly StubTool[];
    readonly authorizationServer?: AuthorizationServerStub;
  },
): Promise<void> {
  if (world.mcpServers.has(name)) throw new Error(`The MCP server "${name}" runs already.`);
  const server = await world.environment.stubs.startMcpServer(input);
  world.mcpServers.set(name, server);
  world.mcpServerTools.set(name, input.tools ?? []);
  world.values.set(name, server.url);
  world.values.set(`${name}Port`, new URL(server.url).port);
}

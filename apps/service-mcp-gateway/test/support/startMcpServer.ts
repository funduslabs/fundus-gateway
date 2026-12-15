import { type StubMcpServerInput, startStubMcpServer } from "@funduslabs/mcp-gateway-upstream/testing";
import type { GatewayWorld } from "./GatewayWorld.ts";
import { exposeHostPort } from "./service/hostPorts.ts";

/**
 * Starts a stub MCP server for the scenario, reachable for the gateway
 * containers at the same URL (`exposeHostPort`), and remembers its URL as
 * `{<name>}`, its port as `{<name>Port}` and its tools.
 */
export async function startMcpServer(
  world: GatewayWorld,
  name: string,
  input: StubMcpServerInput,
): Promise<void> {
  if (world.mcpServers.has(name)) throw new Error(`The MCP server "${name}" runs already.`);
  const server = await startStubMcpServer(input);
  await exposeHostPort(Number(new URL(server.url).port));
  world.mcpServers.set(name, server);
  world.mcpServerTools.set(name, input.tools ?? []);
  world.values.set(name, server.url);
  world.values.set(`${name}Port`, new URL(server.url).port);
}

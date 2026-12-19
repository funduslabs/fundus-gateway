import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { gatewayFixtures } from "../../../../test/fixtures/constants/gatewayFixtures.ts";
import type { GatewayFixtures } from "../../../../test/fixtures/interfaces/GatewayFixtures.ts";
import { fakeGateway } from "../../../../test/fixtures/services/fakeGateway.ts";
import { openConsole } from "../../../services/openConsole.tsx";

/**
 * Opens the console with the fake gateway, as a person who may manage servers.
 * @param path The path below `/mcp-gateway`.
 * @param fixtures What the fake gateway holds.
 * @returns The test platform, the query client and the router.
 */
export async function openVirtualServers(path: string, fixtures: GatewayFixtures = gatewayFixtures) {
  return openConsole(path, { permissions: [permissions.manageServers], fetch: fakeGateway(fixtures) });
}

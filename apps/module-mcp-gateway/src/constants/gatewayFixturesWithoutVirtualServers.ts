import type { GatewayFixtures } from "../interfaces/GatewayFixtures.ts";
import { gatewayFixtures } from "./gatewayFixtures.ts";

/** The same tenant without any virtual server yet. */
export const gatewayFixturesWithoutVirtualServers: GatewayFixtures = {
  ...gatewayFixtures,
  virtualServers: [],
};

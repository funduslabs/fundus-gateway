import { schemaTypes } from "@funduslabs/mcp-gateway-contracts";
import { storeGatewayZedToken } from "./modules/gateway/index.ts";
import { killSwitchRecordType, storeKillSwitchZedToken } from "./modules/kill_switches/index.ts";
import { grantRecordType, storeGrantZedToken } from "./modules/permissions/index.ts";
import { storeServerZedToken } from "./modules/servers/index.ts";
import type { ZedTokenStores } from "./shared/outbox/interfaces/ZedTokenStores.ts";

/**
 * Which module stores the ZedToken of a relationship change, by the SpiceDB
 * object type of the resource it was queued with (ADR G-0011 §7.4.9), or
 * the record type of a module that completes a change when it is applied
 * (`permissions/grant`, `kill_switches/kill_switch`). A module that queues changes with a resource adds
 * its type here.
 */
export const zedTokenStores: ZedTokenStores = {
  [schemaTypes.gateway]: storeGatewayZedToken,
  [schemaTypes.server]: storeServerZedToken,
  [grantRecordType]: storeGrantZedToken,
  [killSwitchRecordType]: storeKillSwitchZedToken,
};

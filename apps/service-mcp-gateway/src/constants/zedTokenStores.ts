import { schemaTypes } from "@fundusstack/mcp-gateway-authz";
import { storeGatewayZedToken } from "../modules/gateway/services/storeGatewayZedToken.ts";
import { killSwitchRecordType } from "../modules/killSwitches/constants/killSwitchConstants.ts";
import { storeKillSwitchZedToken } from "../modules/killSwitches/services/storeKillSwitchZedToken.ts";
import { grantRecordType } from "../modules/permissions/constants/permissionConstants.ts";
import { storeGrantZedToken } from "../modules/permissions/services/storeGrantZedToken.ts";
import { storeServerZedToken } from "../modules/servers/services/storeServerZedToken.ts";
import type { ZedTokenStores } from "../interfaces/ZedTokenStores.ts";

/**
 * Which module stores the ZedToken of a relationship change, by the SpiceDB
 * object type of the resource it was queued with, or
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

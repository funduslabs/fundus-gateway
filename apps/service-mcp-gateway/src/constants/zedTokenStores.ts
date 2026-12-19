import { SCHEMA_TYPES } from "@fundusstack/mcp-gateway-authz";
import { storeGatewayZedToken } from "../services/storeGatewayZedToken.ts";
import { killSwitchRecordType } from "./killSwitchRecordType.ts";
import { storeKillSwitchZedToken } from "../services/storeKillSwitchZedToken.ts";
import { grantRecordType } from "./grantRecordType.ts";
import { storeGrantZedToken } from "../services/storeGrantZedToken.ts";
import { storeServerZedToken } from "../services/storeServerZedToken.ts";
import type { ZedTokenStores } from "../interfaces/ZedTokenStores.ts";

/**
 * Which module stores the ZedToken of a relationship change, by the SpiceDB
 * object type of the resource it was queued with, or
 * the record type of a module that completes a change when it is applied
 * (`permissions/grant`, `kill_switches/kill_switch`). A module that queues changes with a resource adds
 * its type here.
 */
export const zedTokenStores: ZedTokenStores = {
  [SCHEMA_TYPES.gateway]: storeGatewayZedToken,
  [SCHEMA_TYPES.server]: storeServerZedToken,
  [grantRecordType]: storeGrantZedToken,
  [killSwitchRecordType]: storeKillSwitchZedToken,
};

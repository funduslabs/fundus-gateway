import { SCHEMA_TYPES } from "@fundusstack/mcp-gateway-authz";
import { storeGatewayZedToken } from "../services/storeGatewayZedToken.ts";
import { KILL_SWITCH_RECORD_TYPE } from "./KILL_SWITCH_RECORD_TYPE.ts";
import { storeKillSwitchZedToken } from "../services/storeKillSwitchZedToken.ts";
import { GRANT_RECORD_TYPE } from "./GRANT_RECORD_TYPE.ts";
import { storeGrantZedToken } from "../services/storeGrantZedToken.ts";
import { storeServerZedToken } from "../services/storeServerZedToken.ts";
import type { IZedTokenStores } from "../interfaces/IZedTokenStores.ts";

/**
 * Which module stores the ZedToken of a relationship change, by the SpiceDB
 * object type of the resource it was queued with, or
 * the record type of a module that completes a change when it is applied
 * (`permissions/grant`, `kill_switches/kill_switch`). A module that queues changes with a resource adds
 * its type here.
 */
export const zedTokenStores: IZedTokenStores = {
  [SCHEMA_TYPES.gateway]: storeGatewayZedToken,
  [SCHEMA_TYPES.server]: storeServerZedToken,
  [GRANT_RECORD_TYPE]: storeGrantZedToken,
  [KILL_SWITCH_RECORD_TYPE]: storeKillSwitchZedToken,
};

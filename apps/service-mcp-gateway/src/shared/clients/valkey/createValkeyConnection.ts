import { Valkey } from "iovalkey";
import type { GatewayConfig } from "../../../config/interfaces/GatewayConfig.ts";

/**
 * Creates the Valkey connection. It connects in the background and
 * reconnects on its own; commands fail at once while it is down instead of
 * waiting in a queue, so a request never hangs on Valkey.
 */
export function createValkeyConnection(config: Pick<GatewayConfig, "valkey">): Valkey {
  return new Valkey(config.valkey.url, { enableOfflineQueue: false, maxRetriesPerRequest: 1 });
}

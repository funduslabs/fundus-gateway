import { attemptSync, err, type IError, type IResult } from "@fundusstack/core";
import { Valkey } from "iovalkey";
import type { GatewayConfig } from "../../../config/interfaces/GatewayConfig.ts";
import { invalidConnectionUrl } from "../../../config/invalidConnectionUrl.ts";

/**
 * Creates the Valkey connection. It connects in the background and
 * reconnects on its own; commands fail at once while it is down instead of
 * waiting in a queue, so a request never hangs on Valkey. A URL the driver
 * cannot parse fails without repeating it.
 */
export function createValkeyConnection(
  config: Pick<GatewayConfig, "valkey">,
): IResult<Valkey, IError<"invalid_config">> {
  const created = attemptSync(() => {
    return new Valkey(config.valkey.url, { enableOfflineQueue: false, maxRetriesPerRequest: 1 });
  });
  return created.isOk ? created : err(invalidConnectionUrl("products.mcp-gateway.valkey.url"));
}

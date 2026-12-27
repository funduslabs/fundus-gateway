import { attemptSync, err, type IError, type IResult } from "@fundusstack/platform-sdk/core";
import { Valkey } from "iovalkey";
import type { IGatewayConfig } from "../interfaces/IGatewayConfig.ts";
import { invalidConnectionUrl } from "../errors/invalidConnectionUrl.ts";
import { VALKEY_KEY_PREFIX } from "../constants/VALKEY_KEY_PREFIX.ts";

/**
 * Creates the Valkey connection. It connects in the background and
 * reconnects on its own; commands fail at once while it is down instead of
 * waiting in a queue, so a request never hangs on Valkey. Every key gets
 * the prefix `mcp-gateway:` (`VALKEY_KEY_PREFIX`), the keys the gateway's
 * user of a shared Valkey may touch. A URL the driver
 * cannot parse fails without repeating it.
 *
 * @param config - The configuration with the Valkey URL.
 * @returns The connection, or `invalid_config` naming the setting of an unparsable URL.
 */
export function createValkeyConnection(
  config: Pick<IGatewayConfig, "valkey">,
): IResult<Valkey, IError<"invalid_config">> {
  const created = attemptSync(() => {
    return new Valkey(config.valkey.url, {
      enableOfflineQueue: false,
      maxRetriesPerRequest: 1,
      keyPrefix: VALKEY_KEY_PREFIX,
    });
  });
  return created.isOk ? created : err(invalidConnectionUrl("products.mcp-gateway.valkey.url"));
}

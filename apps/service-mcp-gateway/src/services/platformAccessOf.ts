import type { FetchFunction } from "@fundusstack/platform-sdk";
import type { IPlatformConnection } from "../interfaces/IPlatformConnection.ts";

/**
 * The address options of a platform client of the SDK (`createPlatformClient`):
 * the base URL, and with `platform.internalUrl` the internal address and the
 * `fetch` over mutual TLS.
 */
export function platformAccessOf(platform: IPlatformConnection): {
  readonly platformUrl: string;
  readonly internalUrl?: string;
  readonly fetch?: FetchFunction;
} {
  return {
    platformUrl: platform.platformUrl,
    ...(platform.internalUrl === undefined ? {} : { internalUrl: platform.internalUrl }),
    ...(platform.fetch === undefined ? {} : { fetch: platform.fetch }),
  };
}

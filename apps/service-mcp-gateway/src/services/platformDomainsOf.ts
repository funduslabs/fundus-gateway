import type { IPlatformConnection } from "../interfaces/IPlatformConnection.ts";

/**
 * The domains whose tenants the SDK sends a credential for: the platform's
 * and, when the demos have one of their own, that of the demos. Every client
 * of the platform takes both, or it refuses each call for a demo.
 *
 * @param platform - The gateway's connection to the platform.
 * @returns The options `platformUrl` and, when it is configured, `demoPlatformUrl`.
 */
export function platformDomainsOf(platform: IPlatformConnection): {
  readonly platformUrl: string;
  readonly demoPlatformUrl?: string;
} {
  const { platformUrl, demoPlatformUrl } = platform;
  return { platformUrl, ...(demoPlatformUrl === undefined ? {} : { demoPlatformUrl }) };
}

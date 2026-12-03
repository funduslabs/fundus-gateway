import { isFundusError } from "@funduslabs/core";
import { slug } from "@funduslabs/mcp-gateway-contracts";
import { createPlatformClient } from "@funduslabs/platform-sdk";
import type { ApplicationContext } from "../../../shared/interfaces/ApplicationContext.ts";
import type { TenantLicense } from "../interfaces/TenantLicense.ts";

/** The license statuses that give access (ADR G-0012 §12.5); the platform reports a cancelled license past its end as `expired`. */
const ACCESS_STATUSES: ReadonlySet<string> = new Set(["trial", "active", "cancelled"]);

/**
 * The tenant's license of the gateway as the platform reports it now, read
 * with the gateway's product credential for the tenant (ADR 0032 §1), or
 * `undefined` when the tenant holds none: then the platform refuses the
 * credential (`invalid_target`) or lists no license. Any other failure
 * throws, so the platform delivers the event again.
 */
export async function readTenantLicense(
  context: Pick<ApplicationContext, "config" | "platformCredentials">,
  tenantId: string,
): Promise<TenantLicense | undefined> {
  const platform = createPlatformClient({
    platformUrl: context.config.platform.url ?? context.config.platform.baseUrl,
    transport: context.platformCredentials.forTenant(tenantId),
  });
  try {
    const page = await platform.licenses.page({ filter: { product: [slug] } });
    const [license] = page.items;
    if (license === undefined) return undefined;
    return {
      id: license.id,
      access: license.status !== undefined && ACCESS_STATUSES.has(license.status),
      dataRetainedUntil:
        license.dataRetainedUntil === undefined || license.dataRetainedUntil === null
          ? null
          : new Date(license.dataRetainedUntil),
    };
  } catch (error) {
    if (isFundusError(error) && error.details?.["error"] === "invalid_target") return undefined;
    throw error;
  }
}

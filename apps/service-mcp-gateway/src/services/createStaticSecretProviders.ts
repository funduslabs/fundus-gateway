import { err } from "@fundusstack/core";
import { rejectedValueOf } from "./rejectedValueOf.ts";
import type { IResolvedSecret, ISecretResolveContext } from "@fundusstack/secrets";
import type { IGatewayConfig } from "../interfaces/IGatewayConfig.ts";
import type { IGatewaySecretProviders } from "../interfaces/IGatewaySecretProviders.ts";
import type { IGatewaySecretReference } from "../interfaces/IGatewaySecretReference.ts";
import type { ISecretScheme } from "../interfaces/ISecretScheme.ts";
import type { IStaticSecret } from "../interfaces/IStaticSecret.ts";
import { formatGatewaySecretReference } from "./formatGatewaySecretReference.ts";
import { parseGatewaySecretReference } from "./parseGatewaySecretReference.ts";

/**
 * The `static` providers of `secrets.static`: one per scheme its entries
 * use, each answering a reference with the configured value for the
 * tenants the entry names. An unknown reference and one of another tenant
 * are the same `secret_not_found`, so a tenant learns nothing about
 * another tenant's entries.
 *
 * @param config - The gateway's configuration with its `secrets.static` entries.
 * @returns The provider of each scheme the entries use; none without entries.
 */
export function createStaticSecretProviders(config: IGatewayConfig): IGatewaySecretProviders {
  const secrets = new Map<string, IStaticSecret>();
  const schemes = new Set<ISecretScheme>();
  for (const entry of config.secrets.static) {
    const parsed = parseGatewaySecretReference(entry.reference);
    // The configuration schema refuses entries that are no reference.
    if (parsed === undefined) continue;
    schemes.add(parsed.scheme);
    secrets.set(formatGatewaySecretReference(parsed), { value: entry.value, tenantIds: entry.tenantIds });
  }
  const resolve = async (
    reference: IGatewaySecretReference,
    context: ISecretResolveContext,
  ): Promise<IResolvedSecret> => {
    const secret = secrets.get(formatGatewaySecretReference(reference));
    if (
      secret === undefined ||
      (secret.tenantIds !== undefined && !secret.tenantIds.includes(context.tenantId))
    ) {
      // A provider rejects on a failure.
      return rejectedValueOf(
        err({ code: "secret_not_found", detail: "The secret reference names no configured secret." }),
      );
    }
    return { value: secret.value };
  };
  return {
    ...(schemes.has("vault") ? { vault: resolve } : {}),
    ...(schemes.has("azkv") ? { azkv: resolve } : {}),
  };
}

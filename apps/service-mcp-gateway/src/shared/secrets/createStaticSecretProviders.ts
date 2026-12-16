import { FundusError } from "@fundusstack/core";
import {
  type AnySecretProvider,
  formatSecretReference,
  parseSecretReference,
  type ResolvedSecret,
  type SecretReference,
  type SecretResolveContext,
  type SecretScheme,
} from "@fundusstack/secrets";
import type { GatewayConfig } from "../../config/interfaces/GatewayConfig.ts";

/** A static secret: its value and the tenants that may read it (every tenant when absent). */
interface StaticSecret {
  readonly value: string;
  readonly tenantIds: readonly string[] | undefined;
}

/**
 * The `static` providers of `secrets.static`: one per scheme its entries
 * use, each answering a reference with the configured value for the
 * tenants the entry names. An unknown reference and one of another tenant
 * are the same `secret_not_found`, so a tenant learns nothing about
 * another tenant's entries.
 */
export function createStaticSecretProviders(config: GatewayConfig): AnySecretProvider[] {
  const secrets = new Map<string, StaticSecret>();
  const schemes = new Set<SecretScheme>();
  for (const entry of config.secrets.static) {
    const parsed = parseSecretReference(entry.reference);
    // The configuration schema refuses entries that are no reference.
    if (parsed === undefined) continue;
    schemes.add(parsed.scheme);
    secrets.set(formatSecretReference(parsed), { value: entry.value, tenantIds: entry.tenantIds });
  }
  const resolve = async (
    reference: SecretReference,
    context: SecretResolveContext,
  ): Promise<ResolvedSecret> => {
    const secret = secrets.get(formatSecretReference(reference));
    if (
      secret === undefined ||
      (secret.tenantIds !== undefined && !secret.tenantIds.includes(context.tenantId))
    ) {
      throw new FundusError("secret_not_found", "The secret reference names no configured secret.", {
        status: 404,
      });
    }
    return { value: secret.value };
  };
  return [...schemes].map((scheme) => ({ scheme, resolve }) as AnySecretProvider);
}

import { err } from "@fundusstack/core";
import { rejectedValueOf } from "./rejectedValueOf.ts";
import {
  type AnySecretProvider,
  formatSecretReference,
  parseSecretReference,
  type ResolvedSecret,
  type SecretReference,
  type SecretResolveContext,
  type SecretScheme,
} from "@fundusstack/secrets";
import type { IGatewayConfig } from "../interfaces/IGatewayConfig.ts";
import type { IStaticSecret } from "../interfaces/IStaticSecret.ts";

/**
 * The `static` providers of `secrets.static`: one per scheme its entries
 * use, each answering a reference with the configured value for the
 * tenants the entry names. An unknown reference and one of another tenant
 * are the same `secret_not_found`, so a tenant learns nothing about
 * another tenant's entries.
 *
 * @param config - The gateway's configuration with its `secrets.static` entries.
 * @returns One provider per scheme the entries use; none without entries.
 */
export function createStaticSecretProviders(config: IGatewayConfig): AnySecretProvider[] {
  const secrets = new Map<string, IStaticSecret>();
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
      // A `SecretProvider` of `@fundusstack/secrets` rejects on a failure.
      return rejectedValueOf(
        err({ code: "secret_not_found", detail: "The secret reference names no configured secret." }),
      );
    }
    return { value: secret.value };
  };
  return [...schemes].map((scheme): AnySecretProvider => ({ scheme, resolve }));
}

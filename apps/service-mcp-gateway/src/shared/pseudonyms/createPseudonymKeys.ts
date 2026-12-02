import { FundusError } from "@funduslabs/core";
import type { PseudonymKeys } from "@funduslabs/pseudonymization";
import type { GatewayConfig } from "../../config/interfaces/GatewayConfig.ts";

/**
 * The tenant keys of the pseudonymisation from `audit.pseudonymKeys`
 * (ADR 0022 §2): for a tenant and version, the entry of that version that
 * names the tenant, else the one that names no tenant. With
 * `platform.tenancy: multi` every entry names exactly one tenant, and no
 * key is repeated in another entry (of another tenant or version), so a
 * tenant's keys can be destroyed alone; two entries that could answer the
 * same tenant and version are refused. Both fail the start with `invalid_config`, without
 * repeating a key. A missing key fails the call that needs it.
 */
export function createPseudonymKeys(config: Pick<GatewayConfig, "platform" | "audit">): PseudonymKeys {
  const entries = config.audit.pseudonymKeys;
  entries.forEach((entry, index) => {
    if (config.platform.tenancy === "multi" && entry.tenantIds?.length !== 1) {
      throw new FundusError(
        "invalid_config",
        `Invalid configuration: audit.pseudonymKeys.${index}.tenantIds must name exactly one tenant with platform.tenancy multi.`,
      );
    }
    // Compared as bytes: two texts can decode to the same key (padding bits).
    const bytes = Buffer.from(entry.key, "base64");
    if (
      entries.some(
        (other, otherIndex) => otherIndex < index && Buffer.from(other.key, "base64").equals(bytes),
      )
    ) {
      throw new FundusError(
        "invalid_config",
        `Invalid configuration: audit.pseudonymKeys.${index}.key repeats the key of another entry.`,
      );
    }
    const clash = entries.findIndex(
      (other, otherIndex) =>
        otherIndex < index &&
        other.version === entry.version &&
        (other.tenantIds === undefined
          ? entry.tenantIds === undefined
          : entry.tenantIds?.some((tenantId) => other.tenantIds?.includes(tenantId)) === true),
    );
    if (clash !== -1) {
      throw new FundusError(
        "invalid_config",
        `Invalid configuration: audit.pseudonymKeys.${index} gives a tenant a second key of version ${entry.version}.`,
      );
    }
  });
  const keys = entries.map((entry) => ({ ...entry, bytes: Buffer.from(entry.key, "base64") }));
  return {
    keyOf: ({ tenantId, version }) => {
      const matching = keys.filter((entry) => entry.version === version);
      const key =
        matching.find((entry) => entry.tenantIds?.includes(tenantId) === true) ??
        matching.find((entry) => entry.tenantIds === undefined);
      if (key === undefined) {
        return Promise.reject(
          new FundusError(
            "pseudonym_key_missing",
            `No pseudonym key of version ${version} is configured for the tenant.`,
            { status: 500 },
          ),
        );
      }
      return Promise.resolve(Uint8Array.from(key.bytes));
    },
  };
}

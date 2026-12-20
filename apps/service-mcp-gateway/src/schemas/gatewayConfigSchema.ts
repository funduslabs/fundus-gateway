import type { ISecretScheme } from "../interfaces/ISecretScheme.ts";
import { parseGatewaySecretReference } from "../services/parseGatewaySecretReference.ts";
import type { z } from "zod";
import type { IGatewayConfigFields } from "../interfaces/IGatewayConfigFields.ts";
import { gatewayConfigFieldsSchema } from "./gatewayConfigFieldsSchema.ts";

/** The `{tenantId}` placeholder of a Vault path prefix or an Azure Key Vault secret prefix. */
const TENANT_PLACEHOLDER = "{tenantId}";

/**
 * Whether a vault names several tenants without sharing it with every
 * tenant: such tenants are meant to be kept apart, and `*` says that every
 * tenant reads the same secrets on purpose.
 */
function separatesTenants(tenants: "*" | readonly string[]): boolean {
  return tenants !== "*" && tenants.length > 1;
}

/**
 * A `static` entry never shadows a secret of a scheme Vault or Azure Key Vault resolves.
 *
 * @param config - The gateway's section.
 * @param context - The refinement's context, which takes the issues.
 */
function checkStaticShadowing(config: IGatewayConfigFields, context: z.RefinementCtx): void {
  const { secrets } = config;
  const served = new Map<ISecretScheme, string>([
    ...(secrets.vault === undefined ? [] : [["vault", "secrets.vault"] as const]),
    ...(secrets.azureKeyVault === undefined ? [] : [["azkv", "secrets.azureKeyVault"] as const]),
  ]);
  secrets.static.forEach((entry, index) => {
    const scheme = parseGatewaySecretReference(entry.reference)?.scheme;
    const provider = scheme === undefined ? undefined : served.get(scheme);
    if (provider === undefined) return;
    context.addIssue({
      code: "custom",
      path: ["secrets", "static", index, "reference"],
      message: `Must not name a ${scheme}:// secret while ${provider} resolves them.`,
    });
  });
}

/**
 * An https way out and the platform's internal address need `http.tls`: both are served over mutual TLS only.
 *
 * @param config - The gateway's section.
 * @param context - The refinement's context, which takes the issues.
 */
function checkMutualTls(config: IGatewayConfigFields, context: z.RefinementCtx): void {
  if (URL.parse(config.wayOut.url)?.protocol === "https:" && config.http.tls === undefined) {
    context.addIssue({
      code: "custom",
      path: ["wayOut", "url"],
      message: "Needs http.tls: an https way out is served over mutual TLS only.",
    });
  }
  if (config.platform.internalUrl !== undefined && config.http.tls === undefined) {
    context.addIssue({
      code: "custom",
      path: ["platform", "internalUrl"],
      message: "Needs http.tls: the platform answers its internal address over mutual TLS only.",
    });
  }
}

/**
 * A Vault that names several tenants keeps each to its own paths with `{tenantId}` in every mount's path prefix.
 *
 * @param config - The gateway's section.
 * @param context - The refinement's context, which takes the issues.
 */
function checkVaultMounts(config: IGatewayConfigFields, context: z.RefinementCtx): void {
  const { vault } = config.secrets;
  if (vault === undefined || !separatesTenants(vault.tenants)) return;
  for (const [mount, { pathPrefix }] of Object.entries(vault.mounts)) {
    if (pathPrefix?.includes(TENANT_PLACEHOLDER) === true) continue;
    context.addIssue({
      code: "custom",
      path: ["secrets", "vault", "mounts", mount, "pathPrefix"],
      message: `Must contain ${TENANT_PLACEHOLDER} while this Vault names several tenants, or name one tenant or every tenant (*).`,
    });
  }
}

/**
 * An Azure Key Vault that names several tenants keeps each to its own secret names with `{tenantId}` in its secret prefix.
 *
 * @param config - The gateway's section.
 * @param context - The refinement's context, which takes the issues.
 */
function checkAzureVaults(config: IGatewayConfigFields, context: z.RefinementCtx): void {
  for (const [vault, { tenants, secretPrefix }] of Object.entries(
    config.secrets.azureKeyVault?.vaults ?? {},
  )) {
    if (!separatesTenants(tenants) || secretPrefix?.includes(TENANT_PLACEHOLDER) === true) continue;
    context.addIssue({
      code: "custom",
      path: ["secrets", "azureKeyVault", "vaults", vault, "secretPrefix"],
      message: `Must contain ${TENANT_PLACEHOLDER} while this vault names several tenants, or name one tenant or every tenant (*).`,
    });
  }
}

/**
 * zod schema of the gateway's own section with the rules across its parts:
 * a scheme is resolved by one provider, so a `static` entry never shadows
 * a secret in Vault or Azure Key Vault; and a vault that names several
 * tenants keeps each of them to its own paths or secret names with
 * `{tenantId}`, so one tenant's secret is never handed to another. There is
 * no tenancy mode: the same configuration serves one tenant or many, and
 * which tenants read a secret is said by each vault's `tenants` and each
 * static entry's `tenantIds`.
 */
export const gatewayConfigSchema = gatewayConfigFieldsSchema.superRefine((config, context) => {
  checkStaticShadowing(config, context);
  checkMutualTls(config, context);
  checkVaultMounts(config, context);
  checkAzureVaults(config, context);
});

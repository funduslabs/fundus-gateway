import { parseGatewaySecretReference } from "../services/parseGatewaySecretReference.ts";
import { azureKeyVaultConfigSchema } from "@fundusstack/secrets-azure-key-vault";
import { vaultConfigSchema } from "@fundusstack/secrets-vault";
import { z } from "zod";
import { normalizedReferenceOf } from "../services/normalizedReferenceOf.ts";

/** zod schema of `secrets` of the gateway's section. */
export const secretsConfigSchema = z
  .object({
    /**
     * HashiCorp Vault (`@fundusstack/secrets-vault`): address, login
     * (`token`, `approle`, `kubernetes`, credentials by reference), the
     * tenants it serves and the mounts it may read, `kv` for secret
     * references and `dynamic` for dynamic secrets.
     */
    vault: vaultConfigSchema.optional(),
    /**
     * Azure Key Vault (`@fundusstack/secrets-azure-key-vault`): the cloud,
     * the Entra login (credentials by reference) and the vaults it may
     * read with their tenants.
     */
    azureKeyVault: azureKeyVaultConfigSchema.optional(),
    /**
     * Secret references answered from this file, for development, tests
     * and installations without a vault: each maps a reference
     * (`vault://…`, `azkv://…`) of a scheme no provider above serves to
     * its value, itself a reference such as `${env:NAME}`. `tenantIds`
     * limits an entry to those tenants, and another tenant's reference
     * resolves to nothing; without it every tenant of the installation
     * resolves the entry.
     */
    static: z
      .array(
        z.strictObject({
          reference: z
            .string()
            .refine(
              (reference) => parseGatewaySecretReference(reference) !== undefined,
              "Must be a secret reference: vault://<mount>/<path>#<field> or azkv://<vault>/<secret>.",
            ),
          value: z.string().min(1),
          tenantIds: z.array(z.string().min(1)).min(1).optional(),
        }),
      )
      .default([])
      .refine(
        (entries) =>
          new Set(entries.map((entry) => normalizedReferenceOf(entry.reference))).size === entries.length,
        "Must name each reference once.",
      ),
  })
  .prefault({});

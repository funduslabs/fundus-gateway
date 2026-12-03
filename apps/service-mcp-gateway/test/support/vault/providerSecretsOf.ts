import type { TestEnvironment } from "../interfaces/TestEnvironment.ts";
import { testVaultSecrets } from "./testVaultSecrets.ts";

/**
 * `secrets` of a gateway that resolves `vault://` through the test Vault
 * (AppRole login, the KV mount `secret` and the dynamic mount `database`)
 * and `azkv://` through the Azure Key Vault stub (client secret), both
 * without a cache, so a changed secret shows at once, and no `static`
 * entries. `vault` and `azureKeyVault` change their settings, e.g. an
 * address nothing listens on.
 */
export function providerSecretsOf(
  environment: TestEnvironment,
  changes: {
    readonly tenancy?: string;
    readonly static?: readonly unknown[];
    readonly vault?: Readonly<Record<string, unknown>>;
    readonly azureKeyVault?: Readonly<Record<string, unknown>>;
  } = {},
) {
  const { vault, azureKeyVault } = environment;
  return {
    ...(changes.tenancy === undefined ? {} : { tenancy: changes.tenancy }),
    static: changes.static ?? [],
    vault: {
      address: vault.url,
      auth: { method: "approle", roleId: vault.roleId, secretId: vault.secretId },
      tenants: "*",
      mounts: { secret: { kind: "kv" }, database: { kind: "dynamic" } },
      cacheTtl: "0s",
      timeout: "2s",
      ...changes.vault,
    },
    azureKeyVault: {
      authorityHost: azureKeyVault.url,
      auth: {
        method: "clientSecret",
        entraTenantId: "stub-tenant",
        clientId: "00000000-0000-0000-0000-000000000001",
        clientSecret: azureKeyVault.clientSecret,
      },
      vaults: { [testVaultSecrets.azureVault]: { url: azureKeyVault.url, tenants: "*" } },
      cacheTtl: "0s",
      timeout: "2s",
      ...changes.azureKeyVault,
    },
  };
}

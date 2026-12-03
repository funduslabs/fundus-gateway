/**
 * What the test Vault and the Azure Key Vault stub hold. The references
 * are the ones the shared gateway's `static` provider answers too
 * (`testSecrets`), so its definition checks of servers configured through
 * the provider gateway pass; the values differ, so a call shows which
 * provider resolved it.
 */
export const testVaultSecrets = {
  /** `vault://secret/mcp/vault#token`. */
  kvPath: "mcp/vault",
  kvToken: "kv-token-of-vault",
  /** `azkv://fundus-test/vault-token`. */
  azureVault: "fundus-test",
  azureSecret: "vault-token",
  azureToken: "azkv-token-of-vault",
  /** `vault://database/creds/vault#password`: a PostgreSQL login per lease. */
  databaseRole: "vault",
  /** A KV path the gateway's policy does not allow: `vault://secret/restricted/vault#token`. */
  restrictedPath: "restricted/vault",
} as const;

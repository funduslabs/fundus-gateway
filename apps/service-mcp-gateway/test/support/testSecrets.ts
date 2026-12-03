/**
 * The secrets of the gateway's `static` provider in the tests: the token a
 * stub MCP server `<name>` wants (`token-of-<name>`) behind Vault and Azure
 * Key Vault references, a dynamic secret, a value no header can carry, the
 * secret of a client registered at a stub authorization server, and one
 * secret of another tenant.
 */
export const testSecrets = [
  { reference: "vault://secret/mcp/vault#token", value: "token-of-vault" },
  { reference: "azkv://fundus-test/vault-token", value: "token-of-vault" },
  { reference: "vault://secret/mcp/vault-next#token", value: "token-of-vault-next" },
  { reference: "vault://database/creds/vault#password", value: "token-of-vault" },
  { reference: "vault://secret/mcp/jira#token", value: "token-of-jira" },
  { reference: "vault://secret/mcp/broken#token", value: "two\nlines" },
  { reference: "vault://secret/oauth/atlas#client_secret", value: "secret-of-atlas" },
  {
    reference: "vault://secret/mcp/other-tenant#token",
    value: "token-of-vault",
    tenantIds: ["ten_00000000000000000000000000"],
  },
];

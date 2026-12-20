/**
 * The secrets the fake secret provider holds for every organisation of the
 * tests, by reference: the token a stub MCP server `<name>` wants
 * (`token-of-<name>`), a value no header can carry, and the secret of a
 * client registered at a stub authorization server.
 */
export const testSecrets: Readonly<Record<string, string>> = {
  "vault://secret/mcp/vault#token": "token-of-vault",
  "vault://secret/mcp/vault-next#token": "token-of-vault-next",
  "vault://secret/mcp/jira#token": "token-of-jira",
  "vault://secret/mcp/broken#token": "two\nlines",
  "vault://secret/oauth/atlas#client_secret": "secret-of-atlas",
};

/** A secret only another tenant holds: an organisation of the tests cannot resolve it. */
export const otherTenantSecret = {
  tenantId: "ten_00000000000000000000000000",
  reference: "vault://secret/mcp/other-tenant#token",
  secret: "token-of-vault",
} as const;

import type { IServerCredentials } from "@fundusstack/mcp-gateway-sdk";

/** The OAuth configuration of an `oauth_per_person` server nobody configured: all discovered or registered. */
export const discoveredOAuth: NonNullable<IServerCredentials["oauth"]> = {
  issuer: null,
  clientId: null,
  clientSecretReference: null,
  tokenEndpointAuthMethod: null,
  scopes: null,
  redirectUri: "https://acme.example.com/api/mcp-gateway/v1/connection-authorizations/callback/wiki",
};

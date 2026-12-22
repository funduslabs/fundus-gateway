import type { IServerCredentials } from "@fundusstack/mcp-gateway-sdk";

/** How people connect their accounts to an `oauth_per_person` server: its issuer, client, scopes and callback URL. */
export type IServerOAuth = NonNullable<IServerCredentials["oauth"]>;

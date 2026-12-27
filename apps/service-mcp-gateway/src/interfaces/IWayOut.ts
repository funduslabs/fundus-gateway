import type { IWayOutFetch } from "@fundusstack/server-sdk/http";

/**
 * The way out of the platform's gateway (`createWayOut`): every call to a
 * URL a tenant entered, an upstream MCP server or its authorisation server,
 * leaves the installation there (policy § 9.5 (6)).
 */
export interface IWayOut {
  /** Calls a URL for a tenant through the way out, with the gateway's JWT for that tenant. */
  readonly fetchFor: (tenantId: string) => IWayOutFetch;
  /** Closes the connections to the way out once their requests have finished. */
  readonly close: () => Promise<void>;
}

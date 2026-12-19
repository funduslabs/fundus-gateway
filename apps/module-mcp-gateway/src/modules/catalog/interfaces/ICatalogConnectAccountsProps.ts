import type { ICatalogVirtualServer } from "@fundusstack/mcp-gateway-sdk";

/** The virtual server whose tools may need the person's own accounts. */
export interface ICatalogConnectAccountsProps {
  /** The virtual server of the catalog. */
  readonly virtualServer: ICatalogVirtualServer;
}

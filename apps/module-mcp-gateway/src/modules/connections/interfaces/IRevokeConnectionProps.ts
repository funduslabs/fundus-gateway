import type { Connection } from "@fundusstack/mcp-gateway-sdk";

/** The connection to revoke. */
export interface IRevokeConnectionProps {
  /** The connection. */
  readonly connection: Connection;
}

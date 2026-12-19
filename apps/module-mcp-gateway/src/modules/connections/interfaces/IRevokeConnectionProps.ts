import type { IConnection } from "@fundusstack/mcp-gateway-sdk";

/** The connection to revoke. */
export interface IRevokeConnectionProps {
  /** The connection. */
  readonly connection: IConnection;
}

import type { IConnection } from "@fundusstack/gateway-sdk";

/** The connection to revoke. */
export interface IRevokeConnectionProps {
  /** The connection. */
  readonly connection: IConnection;
}

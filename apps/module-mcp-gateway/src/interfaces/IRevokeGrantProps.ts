import type { IPermission } from "@fundusstack/mcp-gateway-sdk";

/** The grant to revoke and the name of its tool. */
export interface IRevokeGrantProps {
  /** The grant. */
  readonly grant: IPermission;
  /** The name of the grant's tool, `null` for a grant on a whole server. */
  readonly toolName: string | null;
}

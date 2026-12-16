import type { Permission } from "@fundusstack/mcp-gateway-sdk";

/** The grant to revoke and the name of its tool. */
export interface IRevokeGrantProps {
  /** The grant. */
  readonly grant: Permission;
  /** The name of the grant's tool, `null` for a grant on a whole server. */
  readonly toolName: string | null;
}

import type { CookieJar } from "@fundusstack/mcp-gateway-installation";

/** What `setUpInstallation` built for the benchmark. */
export interface Installation {
  /** The owner's user id. */
  readonly ownerId: string;
  /** The owner's console session, from accepting the invitation. */
  readonly consoleSession: CookieJar;
  /** The virtual server `support` with the stub's tool `search`. */
  readonly virtualServerId: string;
  /** The stub MCP server `jira`, approved. */
  readonly serverId: string;
}

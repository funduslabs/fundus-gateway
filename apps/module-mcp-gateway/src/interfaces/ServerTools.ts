import type { Server, Tool } from "@fundusstack/mcp-gateway-sdk";

/** The tools of one server, as its last discovery found them. */
export interface ServerTools {
  /** The server. */
  readonly server: Server;
  /** Its tools. */
  readonly tools: readonly Tool[];
}

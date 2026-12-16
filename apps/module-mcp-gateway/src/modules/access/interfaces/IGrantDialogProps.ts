import type { Server, Tool } from "@fundusstack/mcp-gateway-sdk";

/** The server access is granted on, its tools and the one chosen at first. */
export interface IGrantDialogProps {
  /** The server. */
  readonly server: Server;
  /** The server's tools; only approved ones can be granted one by one. */
  readonly tools: readonly Tool[];
  /** The tool chosen at first; the whole server when left out. */
  readonly toolId?: string | undefined;
}

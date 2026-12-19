import type { IServer, ITool } from "@fundusstack/mcp-gateway-sdk";

/** The server access is granted on, its tools and the one chosen at first. */
export interface IGrantDialogProps {
  /** The server. */
  readonly server: IServer;
  /** The server's tools; only approved ones can be granted one by one. */
  readonly tools: readonly ITool[];
  /** The tool chosen at first; the whole server when left out. */
  readonly toolId?: string | undefined;
}

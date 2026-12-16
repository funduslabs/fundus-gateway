import type { VersionedServer } from "@fundusstack/mcp-gateway-sdk";

/** The server whose access is shown, once read. */
export interface IServerAccessDetailProps {
  /** The server. */
  readonly server: VersionedServer;
}

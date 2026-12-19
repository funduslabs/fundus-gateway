import type { IVersionedServer } from "@fundusstack/mcp-gateway-sdk";

/** The server whose status the action changes. */
export interface IServerStatusActionProps {
  /** The server, with the version it was read at. */
  readonly server: IVersionedServer;
}

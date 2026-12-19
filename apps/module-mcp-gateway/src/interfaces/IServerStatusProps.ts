import type { IServer } from "@fundusstack/mcp-gateway-sdk";

/** The status to show. */
export interface IServerStatusProps {
  /** The server's status, which picks the LED's tone and its label. */
  readonly status: IServer["status"];
}

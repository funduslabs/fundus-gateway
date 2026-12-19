import type { IServer } from "@fundusstack/mcp-gateway-sdk";

/** The server whose template's recommendations are shown. */
export interface IRecommendedPermissionsSectionProps {
  /** The server. */
  readonly server: IServer;
}

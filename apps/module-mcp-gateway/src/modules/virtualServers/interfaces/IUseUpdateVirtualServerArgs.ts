import type { VersionedVirtualServer } from "@fundusstack/mcp-gateway-sdk";

/** The virtual server to change, at the version the form started from, and where to go after. */
export interface IUseUpdateVirtualServerArgs {
  /** The virtual server as the form started from it. */
  readonly virtualServer: VersionedVirtualServer;
  /** The path opened once the change is saved. */
  readonly detailPath: string;
}

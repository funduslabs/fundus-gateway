import type { IServer, ITool, IVirtualServer } from "@fundusstack/mcp-gateway-sdk";

/** What tells why clients do not see a selected tool. */
export interface IUnavailabilityOfArgs {
  /** The tool as the virtual server selects it. */
  readonly tool: IVirtualServer["tools"][number];
  /** The tenant's servers. */
  readonly servers: readonly IServer[];
  /** The approval of the tool's definition, when it is known. */
  readonly toolStatus?: ITool["status"] | undefined;
}

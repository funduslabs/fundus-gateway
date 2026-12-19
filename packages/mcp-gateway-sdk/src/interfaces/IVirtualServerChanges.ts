import type { components } from "../generated/v1.ts";

/** What `virtualServers.update` changes: name, description or the tools, which replace the selection. */
export type IVirtualServerChanges = Readonly<
  components["schemas"]["VirtualServersUpdateDocument"]["data"]["attributes"]
>;

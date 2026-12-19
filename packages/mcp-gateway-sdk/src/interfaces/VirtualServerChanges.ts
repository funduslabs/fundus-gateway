import type { components } from "../generated/v1.ts";

/** What `virtualServers.update` changes: name, description or the tools, which replace the selection. */
export type VirtualServerChanges = Readonly<
  components["schemas"]["VirtualServersUpdateDocument"]["data"]["attributes"]
>;

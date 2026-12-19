import type { components } from "../generated/v1.ts";

/** What `virtualServers.create` sends: name and slug, and an optional description and tools. */
export type VirtualServerCreation = Readonly<
  components["schemas"]["VirtualServersCreateDocument"]["data"]["attributes"]
>;

import type { ISelectedTool } from "./ISelectedTool.ts";

/** How the selected tools of a virtual server follow a requested list: the tools to add and the tool IDs to take out. */
export interface IToolSelection {
  /** The tools to add, in the request's order. */
  readonly added: readonly ISelectedTool[];
  /** The IDs of the selected tools no longer requested. */
  readonly removedToolIds: readonly string[];
}

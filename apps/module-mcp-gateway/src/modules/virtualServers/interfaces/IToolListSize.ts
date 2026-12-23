import type { ISizedTool } from "./ISizedTool.ts";

/** The estimated size of a virtual server's tool list. */
export interface IToolListSize {
  /** How many tools clients see at most. */
  readonly toolCount: number;
  /** The estimated size of their definitions in tokens. */
  readonly tokens: number;
  /** Whether the list is unusually large. */
  readonly isLarge: boolean;
  /** The tools with the longest descriptions, longest first. */
  readonly longestDescriptions: readonly ISizedTool[];
}

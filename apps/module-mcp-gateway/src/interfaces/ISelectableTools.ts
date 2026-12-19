import type { IServerTools } from "./IServerTools.ts";

/** Where the tools of the approved servers stand: still loading, failed, or all read. */
export interface ISelectableTools {
  /** Whether the tools of a server are still loading. */
  readonly isPending: boolean;
  /** Whether the tools of a server could not be read. */
  readonly isError: boolean;
  /** Reads the tools again. */
  readonly refetch: () => void;
  /** The approved servers that have tools, each with its tools; complete only when nothing is pending. */
  readonly servers: readonly IServerTools[];
}

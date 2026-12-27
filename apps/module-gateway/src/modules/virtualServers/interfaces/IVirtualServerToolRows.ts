import type { IToolRow } from "./IToolRow.ts";

/** The tools of a virtual server with whether clients see them. */
export interface IVirtualServerToolRows {
  /** The rows of the tools table. */
  readonly rows: readonly IToolRow[];
  /** How many tools clients do not see. */
  readonly unavailableCount: number;
  /** Whether the servers or the tools' definitions cannot be read. */
  readonly isError: boolean;
  /** Whether they are still being read. */
  readonly isLoading: boolean;
  /** Reads the servers and the tools' definitions again. */
  readonly retry: () => void;
}

import type { IPersonErasureCounts } from "./IPersonErasureCounts.ts";

/** What one step of the erasure of a person did. */
export interface IPersonErasureOutcome {
  /** The counts of `mcp-gateway.person.erased` the step contributes. */
  readonly counts: Partial<IPersonErasureCounts>;
  /** The outbox messages of relationship changes the step queued, applied after the commit. */
  readonly messageIds: readonly string[];
}

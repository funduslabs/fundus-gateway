import type { ReidentificationRow } from "./ReidentificationRow.ts";

/** A re-identification with its deadline, as its own tables hold it. */
export interface ReidentificationRecord {
  /** The re-identification. */
  readonly reidentification: ReidentificationRow;
  /** When it is closed unless something happens first; `null` once final. */
  readonly dueAt: Date | null;
}

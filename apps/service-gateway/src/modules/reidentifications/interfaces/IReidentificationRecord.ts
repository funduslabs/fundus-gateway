import type { IReidentificationRow } from "./IReidentificationRow.ts";

/** A re-identification with its deadline, as its own tables hold it. */
export interface IReidentificationRecord {
  /** The re-identification. */
  readonly reidentification: IReidentificationRow;
  /** When it is closed unless something happens first; `null` once final. */
  readonly dueAt: Date | null;
}

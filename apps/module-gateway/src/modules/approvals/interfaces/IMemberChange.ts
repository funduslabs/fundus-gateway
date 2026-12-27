import type { IDiffLine } from "./IDiffLine.ts";

/** One changed member of a tool definition with the diff of its lines. */
export interface IMemberChange {
  /** The name of the member, such as `description`. */
  readonly member: string;
  /** The diff of the member's lines. */
  readonly lines: readonly IDiffLine[];
}

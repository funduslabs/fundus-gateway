import type { DiffLine } from "./DiffLine.ts";

/** One changed member of a tool definition with the diff of its lines. */
export interface MemberChange {
  /** The name of the member, such as `description`. */
  readonly member: string;
  /** The diff of the member's lines. */
  readonly lines: readonly DiffLine[];
}

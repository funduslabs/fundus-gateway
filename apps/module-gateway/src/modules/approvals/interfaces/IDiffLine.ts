/** One line of a diff: in both versions, only in the previous one, or only in the current one. */
export interface IDiffLine {
  /** Whether the line is in both versions, only in the previous one or only in the current one. */
  readonly kind: "same" | "removed" | "added";
  /** The text of the line. */
  readonly text: string;
}

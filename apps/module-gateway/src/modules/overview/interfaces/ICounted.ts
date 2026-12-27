/** The calls of a group and their distinct callers, counted by pseudonym. */
export interface ICounted {
  /** The calls of the group. */
  readonly calls: number;
  /** The distinct callers of the group. */
  readonly people: number;
}

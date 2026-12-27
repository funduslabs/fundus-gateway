/** Where reading a `text/event-stream` stands between two chunks. */
export interface ISseReading {
  /** The start of a line whose end has not arrived yet. */
  readonly line: string;
  /** Whether the last line ended with a CR, so an LF right after it belongs to it. */
  readonly isAfterCr: boolean;
  /** The `data` lines of the event so far. */
  readonly data: readonly string[];
}

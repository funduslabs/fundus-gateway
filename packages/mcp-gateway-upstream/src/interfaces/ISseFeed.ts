import type { ISseReading } from "./ISseReading.ts";

/** What one chunk of a `text/event-stream` gives: the reading after it and the events it completed. */
export interface ISseFeed {
  /** Where the reading stands after the chunk. */
  readonly reading: ISseReading;
  /** The `data` of each event the chunk completed, in order. */
  readonly events: readonly string[];
}

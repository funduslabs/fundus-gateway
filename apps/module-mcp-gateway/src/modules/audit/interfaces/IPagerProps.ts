import type { Dispatch, SetStateAction } from "react";
import type { Cursors } from "./Cursors.ts";

/** The cursors of a list read a page at a time. */
export interface IPagerProps {
  /** The cursors of the pages read so far. */
  readonly cursors: Cursors;
  /** The cursor of the next page, `undefined` on the last one. */
  readonly next: string | undefined;
  /** Changes the cursors. */
  readonly setCursors: Dispatch<SetStateAction<Cursors>>;
}

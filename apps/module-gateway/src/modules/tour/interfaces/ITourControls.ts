import type { ITourCall, ITourFocus } from "@fundusstack/gateway-sdk/contracts";
import type { ITourPosition } from "./ITourPosition.ts";
import type { ITourView } from "./ITourView.ts";

/** The tour as its card shows it, and what a person can do with it. */
export interface ITourControls {
  /** What the card shows. */
  readonly view: ITourView;
  /** Where the person is; undefined before the first start. */
  readonly position: ITourPosition | undefined;
  /** Whether a change is being stored; the buttons wait for it. */
  readonly isSaving: boolean;
  /** Whether the last change could not be stored. */
  readonly hasFailed: boolean;
  /** Whether the person has moved in the tour since the page was loaded, so the focus follows the card. */
  readonly hasMoved: boolean;
  /** Starts the tour with a focus, from its first step. */
  readonly start: (focus: ITourFocus) => void;
  /** Goes on where the person left the tour. */
  readonly resume: () => void;
  /** Goes a number of steps on, or back when negative. */
  readonly move: (by: number) => void;
  /** Remembers that the person made their own call. */
  readonly recordCall: (call: Exclude<ITourCall, "none">) => void;
  /** Leaves the tour, to be continued. */
  readonly leave: () => void;
  /** Ends the tour. */
  readonly finish: () => void;
  /** Shows the choice of a focus. */
  readonly choose: () => void;
  /** Closes the card. */
  readonly close: () => void;
  /** Reads the tour again after it could not be read. */
  readonly retry: () => void;
}

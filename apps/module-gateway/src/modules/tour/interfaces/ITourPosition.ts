import type { ITourCall, ITourFocus, ITourStep } from "@fundusstack/gateway-sdk/contracts";

/** Where a person is in a tour they started. */
export interface ITourPosition {
  /** What they want to see. */
  readonly focus: ITourFocus;
  /** The step they are at. */
  readonly step: ITourStep;
  /** How they made their own call so far. */
  readonly call: ITourCall;
  /** The steps they are shown, those of the focus whose pages they may open. */
  readonly steps: readonly ITourStep[];
  /** The place of the step among `steps`, from 0. */
  readonly index: number;
}

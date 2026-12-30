import type { ITourPlace } from "@fundusstack/gateway-sdk";
import type { ITourStep } from "@fundusstack/gateway-sdk/contracts";

/** What happens once a place of the tour is stored, by the way that led there. */
export interface ITourWays {
  /** The person started or continued the tour. */
  readonly begun: (place: ITourPlace) => void;
  /** The person went `by` steps on, or back when negative, from the step `from`. */
  readonly moved: (place: ITourPlace, by: number, from: ITourStep | undefined) => void;
  /** The person left the tour, to be continued. */
  readonly left: (place: ITourPlace) => void;
  /** The person ended the tour. */
  readonly finished: (place: ITourPlace) => void;
}

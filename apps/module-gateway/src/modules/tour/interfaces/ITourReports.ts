import type { ITourStep } from "@fundusstack/gateway-sdk/contracts";

/** What the tour reports as usage events, each once its place is stored. */
export interface ITourReports {
  /** The person started or continued the tour and is at `step`. */
  readonly begin: (step: ITourStep) => void;
  /** The person went on from `from` to `to`. */
  readonly goOn: (from: ITourStep, to: ITourStep) => void;
  /** The person went back to `to`. The step they came from has neither succeeded nor been left. */
  readonly goBack: (to: ITourStep) => void;
  /** The person left the tour at `step`. */
  readonly leave: (step: ITourStep) => void;
  /** The person finished the tour, whose last step was `step`. */
  readonly finish: (step: ITourStep) => void;
}

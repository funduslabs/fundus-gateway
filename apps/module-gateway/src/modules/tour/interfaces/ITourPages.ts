import type { ITourStep } from "@fundusstack/gateway-sdk/contracts";

/** The pages of the tour's steps. */
export interface ITourPages {
  /** Opens the page of a step. */
  readonly open: (step: ITourStep) => void;
  /** Whether the page of a step, or one below it, is open. */
  readonly isOpen: (step: ITourStep) => boolean;
}

import type { ITourControls } from "./ITourControls.ts";

/** Props of the parts of the tour's card. */
export interface ITourPartProps {
  /** The tour and what the person can do with it. */
  readonly controls: ITourControls;
}

/** Props of `TourStoppedStep`. */
export interface ITourStoppedStepProps {
  /** The step: what a kill switch stops, or the servers that are blocked. */
  readonly step: "stopped" | "blocked";
}

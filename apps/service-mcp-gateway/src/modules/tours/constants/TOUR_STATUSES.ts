import type { ITourStatus } from "../interfaces/ITourStatus.ts";

/** Where a person stands with the guided tour: never started, on its way, left before the end, or through. */
export const TOUR_STATUSES = [
  "not_started",
  "running",
  "left",
  "finished",
] as const satisfies readonly ITourStatus[];

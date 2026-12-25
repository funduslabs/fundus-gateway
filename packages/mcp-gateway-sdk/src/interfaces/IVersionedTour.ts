import type { ITour } from "./ITour.ts";

/** The tour read with its strong `ETag`, which `tour.update` sends back as `ifMatch`. */
export type IVersionedTour = ITour & {
  /** The `ETag` of the tour, as the gateway sent it. */
  readonly etag: string;
};

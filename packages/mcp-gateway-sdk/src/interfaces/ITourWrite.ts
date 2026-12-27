import type { IRequestSettings } from "@fundusstack/platform-sdk/api";

/** Options of `tour.update`. */
export interface ITourWrite extends IRequestSettings {
  /** The `ETag` of the version the change is based on (`etag` of `tour.get`); another version is a `412`. */
  readonly ifMatch: string;
}

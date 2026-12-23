import type { ISettings } from "./ISettings.ts";

/** The settings read with their strong `ETag`, which `settings.update` sends back as `ifMatch`. */
export type IVersionedSettings = ISettings & {
  /** The `ETag` of the settings, as the gateway sent it. */
  readonly etag: string;
};

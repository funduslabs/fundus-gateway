import type { IRequestSettings } from "@fundusstack/platform-sdk/api";

/** Options of `settings.update`. */
export interface ISettingsWrite extends IRequestSettings {
  /** The `ETag` of the version the change is based on (`etag` of `settings.get`); another version is a `412`. */
  readonly ifMatch: string;
}

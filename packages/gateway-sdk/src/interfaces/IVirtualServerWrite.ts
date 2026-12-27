import type { IRequestSettings } from "@fundusstack/platform-sdk/api";

/** Options of `virtualServers.update` and `virtualServers.delete`. */
export interface IVirtualServerWrite extends IRequestSettings {
  /** The `ETag` of the version the change is based on (`etag` of a `VersionedVirtualServer`); another version is a `412`. */
  readonly ifMatch: string;
}

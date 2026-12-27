import type { IRequestSettings } from "@fundusstack/platform-sdk/api";

/** Options of `permissions.delete`. */
export interface IDeletePermissionArgs extends IRequestSettings {
  /** The `ETag` of the grant (`etag` of a `VersionedPermission`); another one is a `412`. */
  readonly ifMatch: string;
}

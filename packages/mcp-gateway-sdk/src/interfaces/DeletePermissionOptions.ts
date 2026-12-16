import type { RequestOptions } from "@fundusstack/api-client";

/** Options of `permissions.delete`. */
export interface DeletePermissionOptions extends RequestOptions {
  /** The `ETag` of the grant (`etag` of a `VersionedPermission`); another one is a `412`. */
  readonly ifMatch: string;
}

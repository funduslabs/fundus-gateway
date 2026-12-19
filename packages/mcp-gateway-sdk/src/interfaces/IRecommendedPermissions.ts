import type { IRecommendedPermission } from "./IRecommendedPermission.ts";

/** The recommended permissions of a server with the `ETag` that applying them needs as `ifMatch`. */
export interface IRecommendedPermissions {
  /** The recommendations the server's catalog template makes, resolved against its tools. */
  readonly items: readonly IRecommendedPermission[];
  /** The `ETag` of the recommendations as resolved, as the gateway sent it. */
  readonly etag: string;
}

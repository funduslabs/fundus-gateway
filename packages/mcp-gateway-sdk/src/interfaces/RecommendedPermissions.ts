import type { RecommendedPermission } from "./RecommendedPermission.ts";

/** The recommended permissions of a server with the `ETag` that applying them needs as `ifMatch`. */
export interface RecommendedPermissions {
  readonly items: readonly RecommendedPermission[];
  /** The `ETag` of the recommendations as resolved, as the gateway sent it. */
  readonly etag: string;
}

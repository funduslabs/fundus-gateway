import type { IPermission } from "./IPermission.ts";

/** A grant read with its strong `ETag`, which `permissions.delete` sends back as `ifMatch`. */
export type IVersionedPermission = IPermission & {
  /** The grant's `ETag`, as the gateway sent it. */
  readonly etag: string;
};

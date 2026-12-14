import type { Permission } from "./Permission.ts";

/** A grant read with its strong `ETag`, which `permissions.delete` sends back as `ifMatch`. */
export type VersionedPermission = Permission & {
  /** The grant's `ETag`, as the gateway sent it. */
  readonly etag: string;
};

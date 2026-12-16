import type { RequestOptions } from "@fundusstack/api-client";

/** Options of `virtualServers.update` and `virtualServers.delete`. */
export interface VirtualServerWriteOptions extends RequestOptions {
  /** The `ETag` of the version the change is based on (`etag` of a `VersionedVirtualServer`); another version is a `412`. */
  readonly ifMatch: string;
}

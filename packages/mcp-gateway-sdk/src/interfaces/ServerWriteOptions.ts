import type { RequestOptions } from "@funduslabs/api-client";

/** Options of `servers.update` and `servers.remove`. */
export interface ServerWriteOptions extends RequestOptions {
  /** The `ETag` of the version the change is based on (`etag` of a `VersionedServer`); another version is a `412`. */
  readonly ifMatch: string;
}

import type { RequestOptions } from "@fundusstack/api-client";

/** Options of `connections.delete`. */
export interface DeleteConnectionOptions extends RequestOptions {
  /** The `ETag` of the connection (`etag` of a `VersionedConnection`); another one is a `412`. */
  readonly ifMatch: string;
}

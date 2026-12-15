import type { Connection } from "./Connection.ts";

/** A connection read with its strong `ETag`, which `connections.delete` sends back as `ifMatch`. */
export type VersionedConnection = Connection & {
  /** The connection's `ETag`, as the gateway sent it. */
  readonly etag: string;
};

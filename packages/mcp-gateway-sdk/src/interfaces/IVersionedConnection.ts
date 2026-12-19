import type { IConnection } from "./IConnection.ts";

/** A connection read with its strong `ETag`, which `connections.delete` sends back as `ifMatch`. */
export type IVersionedConnection = IConnection & {
  /** The connection's `ETag`, as the gateway sent it. */
  readonly etag: string;
};

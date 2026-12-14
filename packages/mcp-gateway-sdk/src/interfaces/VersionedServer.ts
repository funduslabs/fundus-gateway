import type { Server } from "./Server.ts";

/** A server read with its strong `ETag`, which `servers.update` and `servers.delete` send back as `ifMatch`. */
export type VersionedServer = Server & {
  /** The server's `ETag`, as the gateway sent it. */
  readonly etag: string;
};

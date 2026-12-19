import type { IServer } from "./IServer.ts";

/** A server read with its strong `ETag`, which `servers.update` and `servers.delete` send back as `ifMatch`. */
export type IVersionedServer = IServer & {
  /** The server's `ETag`, as the gateway sent it. */
  readonly etag: string;
};

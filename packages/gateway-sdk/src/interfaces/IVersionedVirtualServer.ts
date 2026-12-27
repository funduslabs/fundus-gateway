import type { IVirtualServer } from "./IVirtualServer.ts";

/** A virtual server read with its strong `ETag`, which `virtualServers.update` and `virtualServers.delete` send back as `ifMatch`. */
export type IVersionedVirtualServer = IVirtualServer & {
  /** The virtual server's `ETag`, as the gateway sent it. */
  readonly etag: string;
};

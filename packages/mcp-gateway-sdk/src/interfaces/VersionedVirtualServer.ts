import type { VirtualServer } from "./VirtualServer.ts";

/** A virtual server read with its strong `ETag`, which `virtualServers.update` and `virtualServers.delete` send back as `ifMatch`. */
export type VersionedVirtualServer = VirtualServer & {
  /** The virtual server's `ETag`, as the gateway sent it. */
  readonly etag: string;
};

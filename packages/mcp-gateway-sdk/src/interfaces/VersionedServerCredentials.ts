import type { ServerCredentials } from "./ServerCredentials.ts";

/** A server's credential configuration with its strong `ETag`, which `servers.updateCredentials` sends back as `ifMatch`. */
export type VersionedServerCredentials = ServerCredentials & {
  /** The configuration's `ETag`, as the gateway sent it. */
  readonly etag: string;
};

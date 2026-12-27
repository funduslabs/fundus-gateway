import type { IServerCredentials } from "./IServerCredentials.ts";

/** A server's credential configuration with its strong `ETag`, which `servers.updateCredentials` sends back as `ifMatch`. */
export type IVersionedServerCredentials = IServerCredentials & {
  /** The configuration's `ETag`, as the gateway sent it. */
  readonly etag: string;
};

import type { RequestOptions } from "@fundusstack/api-client";

/** Options of `servers.update`, `servers.delete` and `servers.updateCredentials`. */
export interface ServerWriteOptions extends RequestOptions {
  /** The `ETag` of the version the change is based on (`etag` of a `VersionedServer` or `VersionedServerCredentials`); another version is a `412`. */
  readonly ifMatch: string;
}

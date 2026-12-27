import type { IRequestSettings } from "@fundusstack/platform-sdk/api";

/** Options of `servers.update`, `servers.delete` and `servers.updateCredentials`. */
export interface IServerWrite extends IRequestSettings {
  /** The `ETag` of the version the change is based on (`etag` of a `VersionedServer` or `VersionedServerCredentials`); another version is a `412`. */
  readonly ifMatch: string;
}

import type { IRequestSettings } from "@fundusstack/platform-sdk/api";

/** Options of `connections.delete`. */
export interface IDeleteConnectionArgs extends IRequestSettings {
  /** The `ETag` of the connection (`etag` of a `VersionedConnection`); another one is a `412`. */
  readonly ifMatch: string;
}

/** The server whose credentials are saved, at the version they were read. */
export interface IUseSaveServerCredentialsArgs {
  /** The server. */
  readonly serverId: string;
  /** The `ETag` of the credentials the form was filled from. */
  readonly etag: string;
}

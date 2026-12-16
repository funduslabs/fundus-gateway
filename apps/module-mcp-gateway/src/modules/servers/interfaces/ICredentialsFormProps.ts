import type { Server, VersionedServerCredentials } from "@fundusstack/mcp-gateway-sdk";

/** The server whose credentials the form changes, and the version they were read at. */
export interface ICredentialsFormProps {
  /** The server. */
  readonly server: Server;
  /** The credentials with their `ETag`. */
  readonly current: VersionedServerCredentials;
}

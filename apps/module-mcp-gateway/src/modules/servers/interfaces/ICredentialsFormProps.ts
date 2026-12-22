import type { IServer, IVersionedServerCredentials } from "@fundusstack/mcp-gateway-sdk";
import type { useSaveServerCredentials } from "../hooks/useSaveServerCredentials.ts";

/** The server whose credentials the form changes, and the version they were read at. */
export interface ICredentialsFormProps {
  /** The server. */
  readonly server: IServer;
  /** The credentials with their `ETag`. */
  readonly current: IVersionedServerCredentials;
  /** Saves the credentials at the version they were read with. */
  readonly save: ReturnType<typeof useSaveServerCredentials>;
}

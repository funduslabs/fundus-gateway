import type { IServer } from "@fundusstack/mcp-gateway-sdk";
import type { useSaveServerCredentials } from "../hooks/useSaveServerCredentials.ts";
import type { IServerOAuth } from "./IServerOAuth.ts";

/** An `oauth_per_person` server and the OAuth configuration its client is part of. */
export interface IOAuthClientProps {
  /** The server. */
  readonly server: IServer;
  /** Its OAuth configuration as read. */
  readonly oauth: IServerOAuth;
  /** Saves the configuration at the version it was read with. */
  readonly save: ReturnType<typeof useSaveServerCredentials>;
}

import type { IResult } from "@fundusstack/core";
import type { InstallationError } from "./InstallationError.ts";

/** An MCP client registered at the platform (`connectClient`) that asks for tokens with the person's console session. */
export interface ConnectedClient {
  /** A fresh access token for the MCP URL, through the authorization code flow with PKCE. */
  accessToken(): Promise<IResult<string, InstallationError>>;
}

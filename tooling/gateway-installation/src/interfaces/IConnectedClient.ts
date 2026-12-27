import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IInstallationError } from "./IInstallationError.ts";

/** An MCP client registered at the platform (`connectClient`) that asks for tokens with the person's console session. */
export interface IConnectedClient {
  /** A fresh access token for the MCP URL, through the authorization code flow with PKCE. */
  accessToken(): Promise<IResult<string, IInstallationError>>;
}

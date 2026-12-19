import type { CookieJar } from "../CookieJar.ts";
import type { IAuthorizationServerMetadata } from "./IAuthorizationServerMetadata.ts";

/** What a connected client asks for a token with (`requestAccessToken` of `connectClient`). */
export interface IRequestAccessTokenArgs {
  /** The MCP URL, the RFC 8707 `resource` of every token. */
  readonly mcpUrl: string;
  /** The console session of the person the client acts for. */
  readonly browser: CookieJar;
  /** The authorization server's metadata. */
  readonly metadata: IAuthorizationServerMetadata;
  /** The id of the registered client. */
  readonly clientId: string;
}

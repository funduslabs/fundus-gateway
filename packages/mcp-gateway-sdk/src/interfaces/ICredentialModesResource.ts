import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IApiError, IRequestSettings } from "@fundusstack/platform-sdk/api";
import type { ICredentialMode } from "./ICredentialMode.ts";

/** The credential modes of the installation, `/v1/credential-modes`: read with `mcp-gateway.manage_servers`. */
export interface ICredentialModesResource {
  /**
   * `GET /v1/credential-modes`: the modes a server can be registered with, read page by page.
   */
  readonly list: (options?: IRequestSettings) => Promise<IResult<readonly ICredentialMode[], IApiError>>;
}
